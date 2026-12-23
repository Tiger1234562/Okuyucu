// Kendini güncelleme. GitHub'daki "windows" sürümünün yanında duran surum.json'a bakar,
// yeni kurulumu indirir, özetini doğrular; kullanıcı onaylayınca kurar ve uygulamayı yeniden açar.
// Adres burada sabittir, arayüz başka bir dosya çalıştıramaz.
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;

const BASE: &str = "https://github.com/Tiger1234562/Okuyucu/releases/download/windows";
const FILE: &str = "Okuyucu-Setup.exe";
const MAX: u64 = 200 * 1024 * 1024;

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
pub struct Release {
    pub surum: String,
    pub ozet: String,
    pub boyut: u64,
}

pub struct Updater {
    dir: PathBuf,
    base: String,
    ready: Mutex<Option<(PathBuf, Release)>>,
}

fn number(v: &str) -> Option<[u64; 3]> {
    let p: Vec<u64> = v.split('.').map(|x| x.parse().ok()).collect::<Option<_>>()?;
    p.try_into().ok()
}
pub fn newer(a: &str, b: &str) -> bool {
    matches!((number(a), number(b)), (Some(x), Some(y)) if x > y)
}
fn hash(path: &Path) -> Result<String, String> {
    let mut f = std::fs::File::open(path).map_err(|e| e.to_string())?;
    let (mut h, mut buf) = (Sha256::new(), vec![0u8; 64 * 1024]);
    loop {
        match f.read(&mut buf).map_err(|e| e.to_string())? {
            0 => return Ok(h.finalize().iter().map(|b| format!("{b:02x}")).collect()),
            n => h.update(&buf[..n]),
        }
    }
}
fn web() -> Result<ureq::Agent, String> {
    let tls = native_tls::TlsConnector::new().map_err(|e| e.to_string())?; // Windows'un kendi TLS'i ve sertifikaları
    Ok(ureq::AgentBuilder::new().tls_connector(Arc::new(tls)).timeout_connect(Duration::from_secs(15)).timeout_read(Duration::from_secs(30)).user_agent("Okuyucu").build())
}

impl Updater {
    pub fn new(dir: PathBuf) -> Self {
        let _ = std::fs::remove_dir_all(&dir); // önceki güncellemenin kurulumu
        #[allow(unused_mut)]
        let mut base = BASE.to_string();
        #[cfg(debug_assertions)]
        if let Ok(u) = std::env::var("OKUYUCU_SURUM_ADRESI") {
            base = u;
        }
        Self { dir, base, ready: Mutex::new(None) }
    }
    /// Kurulu olandan yeni bir sürüm varsa onu döner.
    pub fn check(&self, mine: &str) -> Result<Option<Release>, String> {
        let mut s = String::new();
        let r = web()?.get(&format!("{}/surum.json", self.base)).call().map_err(|e| e.to_string())?;
        r.into_reader().take(4096).read_to_string(&mut s).map_err(|e| e.to_string())?;
        let r: Release = serde_json::from_str(&s).map_err(|e| e.to_string())?;
        Ok(newer(&r.surum, mine).then_some(r))
    }
    /// İndirir ve doğrular. Aynı sürüm zaten indiyse yeniden indirmez.
    pub fn download(&self, r: &Release, step: impl Fn(u64)) -> Result<(), String> {
        let mut ready = self.ready.lock().map_err(|e| e.to_string())?;
        if ready.as_ref().is_some_and(|(p, x)| x == r && p.is_file()) {
            return Ok(());
        }
        if r.boyut == 0 || r.boyut > MAX {
            return Err("Beklenmeyen dosya boyutu.".into());
        }
        std::fs::create_dir_all(&self.dir).map_err(|e| e.to_string())?;
        let path = self.dir.join(FILE);
        let mut rd = web()?.get(&format!("{}/{FILE}", self.base)).call().map_err(|e| e.to_string())?.into_reader().take(r.boyut + 1);
        let mut out = std::fs::File::create(&path).map_err(|e| e.to_string())?;
        let (mut buf, mut got, mut last) = (vec![0u8; 64 * 1024], 0u64, 0u64);
        loop {
            let n = rd.read(&mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            out.write_all(&buf[..n]).map_err(|e| e.to_string())?;
            got += n as u64;
            if got * 100 / r.boyut != last {
                last = got * 100 / r.boyut;
                step(last.min(100));
            }
        }
        out.sync_all().map_err(|e| e.to_string())?;
        drop(out);
        if got != r.boyut || !hash(&path)?.eq_ignore_ascii_case(&r.ozet) {
            let _ = std::fs::remove_file(&path);
            return Err("İnen dosya doğrulanamadı.".into());
        }
        *ready = Some((path, r.clone()));
        Ok(())
    }
    /// İnmiş kurulumun yolu. Çalıştırmadan hemen önce bir kez daha doğrulanır.
    pub fn installer(&self) -> Result<PathBuf, String> {
        let ready = self.ready.lock().map_err(|e| e.to_string())?;
        let (p, r) = ready.as_ref().ok_or("Önce indirilmeli.")?;
        if !hash(p)?.eq_ignore_ascii_case(&r.ozet) {
            return Err("Kurulum dosyası değişmiş.".into());
        }
        Ok(p.clone())
    }
}

/// /P: soru sormadan kur, /UPDATE: kısayollara dokunma, /R: bitince uygulamayı aç.
#[cfg(windows)]
pub fn launch(setup: &Path) -> Result<(), String> {
    std::process::Command::new(setup).args(["/P", "/UPDATE", "/R"]).spawn().map(|_| ()).map_err(|e| format!("Kurulum başlatılamadı: {e}"))
}
#[cfg(not(windows))]
pub fn launch(_setup: &Path) -> Result<(), String> {
    Err("Yalnız Windows'ta kurulabilir.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::TcpListener;

    /// Tek dosyalık küçük sunucu: surum.json ve kurulum.
    fn serve(json: String, exe: Vec<u8>) -> String {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let at = format!("http://{}", l.local_addr().unwrap());
        std::thread::spawn(move || {
            for s in l.incoming() {
                let mut s = s.unwrap();
                let mut b = [0u8; 2048];
                let n = s.read(&mut b).unwrap();
                let body = if String::from_utf8_lossy(&b[..n]).contains("surum.json") { json.clone().into_bytes() } else { exe.clone() };
                let _ = write!(s, "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len());
                let _ = s.write_all(&body);
            }
        });
        at
    }
    fn updater(name: &str, json: String, exe: Vec<u8>) -> Updater {
        let mut u = Updater::new(std::env::temp_dir().join(format!("okuyucu-guncelleme-{name}-{}", std::process::id())));
        u.base = serve(json, exe);
        u
    }
    fn sha(b: &[u8]) -> String {
        Sha256::digest(b).iter().map(|x| format!("{x:02x}")).collect()
    }

    #[test]
    fn surum_karsilastirma() {
        assert!(newer("0.2.10", "0.2.9") && newer("0.3.0", "0.2.99") && newer("1.0.0", "0.9.9"));
        assert!(!newer("0.2.9", "0.2.9") && !newer("0.2.8", "0.2.9") && !newer("bozuk", "0.0.1") && !newer("0.2", "0.1.0"));
    }
    #[test]
    fn indir_dogrula() {
        let exe = vec![7u8; 300_000];
        let u = updater("iyi", format!(r#"{{"surum":"0.2.9","ozet":"{}","boyut":300000}}"#, sha(&exe)), exe.clone());
        assert!(u.installer().is_err(), "inmeden kurulamaz");
        assert_eq!(u.check("0.2.9").unwrap(), None);
        let r = u.check("0.2.8").unwrap().unwrap();
        let last = std::cell::Cell::new(0);
        u.download(&r, |p| last.set(p)).unwrap();
        assert_eq!(last.get(), 100);
        let p = u.installer().unwrap();
        assert_eq!(std::fs::read(&p).unwrap(), exe);
        std::fs::write(&p, b"baska bir sey").unwrap();
        assert!(u.installer().is_err(), "sonradan değişen dosya çalıştırılmaz");
        let _ = std::fs::remove_dir_all(&u.dir);
    }
    #[test]
    fn bozuk_dosya_reddedilir() {
        for (ad, boyut, ozet) in [("ozet", 1000, "00".repeat(32)), ("kisa", 2000, sha(&[1u8; 1000])), ("uzun", 500, sha(&[1u8; 1000])), ("bos", 0, sha(&[]))] {
            let u = updater(ad, format!(r#"{{"surum":"9.0.0","ozet":"{ozet}","boyut":{boyut}}}"#), vec![1u8; 1000]);
            let r = u.check("0.1.0").unwrap().unwrap();
            assert!(u.download(&r, |_| ()).is_err() && u.installer().is_err() && !u.dir.join(FILE).exists(), "{ad}");
            let _ = std::fs::remove_dir_all(&u.dir);
        }
    }
}
