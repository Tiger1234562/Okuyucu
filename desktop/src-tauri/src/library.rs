//! Kitaplığın diskteki hali: %LOCALAPPDATA%\com.tiger.okuyucu\kitaplik\{meta,body,file,marks,stats}\{anahtar}
//! Her dosya önce geçici adla yazılır, sonra yerine taşınır; elektrik kesilse de yarım dosya kalmaz.

use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};

const STORES: [&str; 5] = ["meta", "body", "file", "marks", "stats"];
static N: AtomicU32 = AtomicU32::new(0);

pub struct Library {
    pub root: PathBuf,
}

impl Library {
    pub fn open(root: PathBuf) -> std::io::Result<Self> {
        for s in STORES {
            let dir = root.join(s);
            fs::create_dir_all(&dir)?;
            for e in fs::read_dir(&dir)?.flatten() {
                if e.path().extension().is_some_and(|x| x == "tmp") {
                    let _ = fs::remove_file(e.path());
                }
            }
        }
        Ok(Self { root })
    }

    /// Yalnız bilinen klasörler ve düz adlar: "../" gibi yollar buradan geçemez.
    fn slot(&self, store: &str, key: &str) -> Result<PathBuf, String> {
        let ok = !key.is_empty() && key.len() <= 80 && key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_');
        if !STORES.contains(&store) || !ok {
            return Err("geçersiz ad".into());
        }
        Ok(self.root.join(store).join(format!("{key}.{}", if store == "file" { "bin" } else { "json" })))
    }

    pub fn put(&self, store: &str, key: &str, data: &[u8]) -> Result<(), String> {
        let to = self.slot(store, key)?;
        let tmp = to.with_extension(format!("{}.tmp", N.fetch_add(1, Ordering::Relaxed)));
        let run = || -> std::io::Result<()> {
            let mut f = fs::File::create(&tmp)?;
            f.write_all(data)?;
            f.sync_all()?;
            drop(f);
            fs::rename(&tmp, &to)
        };
        run().map_err(|e| {
            let _ = fs::remove_file(&tmp);
            format!("Diske yazılamadı: {e}")
        })
    }

    pub fn get(&self, store: &str, key: &str) -> Result<Option<Vec<u8>>, String> {
        match fs::read(self.slot(store, key)?) {
            Ok(b) => Ok(Some(b)),
            Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
            Err(e) => Err(format!("Diskten okunamadı: {e}")),
        }
    }

    /// Klasördeki bütün JSON'ları tek dizide verir. Bozuk dosya ötekileri engellemez, yalnız atlanır.
    pub fn all(&self, store: &str) -> Result<Vec<u8>, String> {
        self.slot(store, "x")?;
        let mut out = vec![b'['];
        for e in fs::read_dir(self.root.join(store)).map_err(|e| e.to_string())?.flatten() {
            if e.path().extension().is_none_or(|x| x != "json") {
                continue;
            }
            let Ok(b) = fs::read(e.path()) else { continue };
            if serde_json::from_slice::<serde::de::IgnoredAny>(&b).is_err() {
                continue;
            }
            if out.len() > 1 {
                out.push(b',');
            }
            out.extend_from_slice(&b);
        }
        out.push(b']');
        Ok(out)
    }

    pub fn del(&self, store: &str, key: &str) -> Result<(), String> {
        match fs::remove_file(self.slot(store, key)?) {
            Err(e) if e.kind() != ErrorKind::NotFound => Err(format!("Silinemedi: {e}")),
            _ => Ok(()),
        }
    }
}

const BOOKS: [&str; 8] = ["epub", "pdf", "txt", "md", "markdown", "html", "htm", "xhtml"];
pub fn is_book(p: &Path) -> bool {
    p.extension().and_then(|e| e.to_str()).is_some_and(|e| BOOKS.contains(&e.to_ascii_lowercase().as_str()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn lib(name: &str) -> Library {
        let d = std::env::temp_dir().join(format!("okuyucu-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        Library::open(d).unwrap()
    }

    #[test]
    fn yaz_oku_sil() {
        let l = lib("a");
        assert_eq!(l.get("meta", "k1").unwrap(), None);
        l.put("meta", "k1", br#"{"title":"Kuzey"}"#).unwrap();
        l.put("meta", "k1", br#"{"title":"Yeni"}"#).unwrap();
        assert_eq!(l.get("meta", "k1").unwrap().unwrap(), br#"{"title":"Yeni"}"#);
        l.del("meta", "k1").unwrap();
        l.del("meta", "k1").unwrap();
        assert_eq!(l.get("meta", "k1").unwrap(), None);
        fs::remove_dir_all(&l.root).unwrap();
    }

    #[test]
    fn disari_cikilamaz() {
        let l = lib("b");
        for k in ["", "..", "../x", "a/b", "a\\b", "C:x", "a.b"] {
            assert!(l.put("meta", k, b"{}").is_err(), "{k}");
        }
        assert!(l.put("baska", "x", b"{}").is_err());
        fs::remove_dir_all(&l.root).unwrap();
    }

    #[test]
    fn bozuk_dosya_kitapligi_kilitlemez() {
        let l = lib("c");
        l.put("meta", "a", b"{\"id\":1}").unwrap();
        l.put("meta", "b", b"{\"id\":").unwrap();
        l.put("meta", "c", b"{\"id\":3}").unwrap();
        let v: serde_json::Value = serde_json::from_slice(&l.all("meta").unwrap()).unwrap();
        assert_eq!(v.as_array().unwrap().len(), 2);
        fs::write(l.root.join("meta").join("yarim.0.tmp"), b"x").unwrap();
        let l = Library::open(l.root).unwrap();
        assert!(!l.root.join("meta").join("yarim.0.tmp").exists());
        fs::remove_dir_all(&l.root).unwrap();
    }

    #[test]
    fn kitap_uzantilari() {
        assert!(is_book(Path::new("C:/a/Soul Hunter.PDF")) && is_book(Path::new("x.epub")));
        assert!(!is_book(Path::new("x.exe")) && !is_book(Path::new("--flag")));
    }
}
