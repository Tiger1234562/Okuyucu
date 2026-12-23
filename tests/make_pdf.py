# Soul Hunter PDF'inin sayfa düzenini taklit eden, uydurma metinli deneme kitabı
import random
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle as S
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
D='/usr/share/fonts/truetype/liberation/LiberationSans-'
for n,f in (('L','Regular'),('LB','Bold'),('LI','Italic'),('LBI','BoldItalic')): pdfmetrics.registerFont(TTFont(n,D+f+'.ttf'))
pdfmetrics.registerFontFamily('L',normal='L',bold='LB',italic='LI',boldItalic='LBI')
LD=18.15; base=dict(fontName='L',fontSize=14.67,leading=LD)
body=S('b',firstLineIndent=18,alignment=4,**base); first=S('f',parent=body,firstLineIndent=0)
title=S('t',alignment=1,fontName='LB',fontSize=16.5,leading=20); sig=S('s',alignment=2,**dict(base,fontName='LB'))
epi=S('e',alignment=4,**dict(base,fontName='LBI')); note=S('n',fontName='L',fontSize=9.6,leading=11.6,leftIndent=15,firstLineIndent=-15)
W,X,TOP=458,77.3,715
random.seed(4)
A="Gemi karanlığın içinde ağır ağır döndü.|Koridorun ucunda tek bir lamba yanıyordu, ışığı ölgün ve sarıydı.|Kaptan elini korkuluğa koydu, soğuk metalin titreşimini avcunda hissetti.|“Yaklaşıyorlar,” dedi dümenci, sesi fısıltıdan farksızdı.|Kimse cevap vermedi.|<i>Kuzey Yıldızı</i> yüz yıldır bu sularda yol alıyordu, gövdesi her fırtınanın izini taşıyordu.|“Işıkları söndürün.”|Şafak sökene dek kimse yerinden kımıldamadı, çünkü geçen gece olanları hepsi hatırlıyordu.|Uzakta, sisin ardında bir çan üç kez çaldı ve ses suyun üzerinde kaybolup gitti.|Yaşlı tayfa gözlerini kısarak ufka baktı, sonra başını iki yana salladı.".split('|')
c=canvas.Canvas('test/deneme.pdf',pagesize=(612,792)); pg=0; plan=[]
c.setTitle('Kuzey Yıldızı'); c.setAuthor('Deneme Yazarı')
def foot(ns):
    global pg
    if ns:
        ps=[Paragraph('%d\u2002<b>%s:</b> %s'%n,note) for n in ns]; t=sum(p.wrap(W,999)[1]+2 for p in ps); y=TOP-672+t
        c.line(X,y+5,X+110,y+5)
        for p in ps: h=p.wrap(W,999)[1]; y-=h; p.drawOn(c,X,y); y-=2
    c.setFont('L',9); c.drawCentredString(306,24,str(pg)); c.showPage()
c.setFillColorRGB(.12,.2,.3); c.rect(0,0,612,792,fill=1); c.setFillColorRGB(1,1,1); c.setFont('LB',44); c.drawCentredString(306,420,'KUZEY YILDIZI'); c.showPage(); pg=1
out=[]
for ch,(num,name) in enumerate((('I','SİSİN İÇİNDE'),('II','ÇAN'),('III','GECE NÖBETİ'),('IV','DÖNÜŞ'))):
    q=[('sp',50),Paragraph(num,title),Paragraph(name,title),('sp',LD),Paragraph('“Deniz unutmaz. Yalnızca bekler, sabırla bekler ve sonunda hepimizi hatırlar.”',epi),Paragraph('—Eski bir denizci sözü',sig),('sp',LD)]
    k=0; nt={}
    for i in range(46):
        s=[random.choice(A) for _ in range(random.randint(1,6))]
        if i%6==2: k+=1; s.insert(1,'Subay <super rise="5" size="9">%d</super> selam verdi.'%k if 0 else 'Bütün <i>sancak</i> tarafı<super rise="5" size="9">%d</super> suskundu.'%k); nt[k]=(k,'Sancak','Geminin sağ tarafı. Sol tarafına iskele denir; bu ad kıyıya yanaşılan yandan gelir ve bölüm %d içinde %d. nottur.'%(ch+1,k))
        q.append(Paragraph(' '.join(s),first if i in(0,20) else body)); 
        if i==19: q.append(('sp',LD))
    c.bookmarkPage('c%d'%ch); c.addOutlineEntry(num+': '+name,'c%d'%ch,0); pg+=0
    y=0; ns=[]
    def nums(m):
        L=[]
        for f in m.frags:
            if getattr(f,'rise',0) and f.text.strip().isdigit(): L.append(int(f.text))
        for l in getattr(getattr(m,'blPara',None),'lines',[]):
            for ww in getattr(l,'words',[]) or []:
                if getattr(ww,'rise',0) and ww.text.strip().isdigit(): L.append(int(ww.text))
        return sorted(set(L))
    while q:
        b=q[0]
        if isinstance(b,tuple): y+=b[1]; q.pop(0); continue
        h=b.wrap(W,999)[1]; room=600-y-28*len(nums(b))
        if h<=room: b.drawOn(c,X,TOP-y-h); y+=h; ns+=[nt[k] for k in nums(b) if nt[k] not in ns]; q.pop(0); continue
        sp=b.split(W,room) if room>40 else []
        if len(sp)==2:
            h=sp[0].wrap(W,999)[1]; sp[0].drawOn(c,X,TOP-y-h); ns+=[nt[k] for k in nums(sp[0]) if nt[k] not in ns]; q[0]=sp[1]
        pg+=1; foot(ns); ns=[]; y=0
    pg+=1; foot(ns)
c.save(); print(pg)
