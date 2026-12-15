"""Generator SFX Royal Card Battle. Jalankan dari root game: python3 tools/make_sfx.py  (butuh numpy, scipy, ffmpeg)."""
import numpy as np, subprocess, os
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100; OUT='assets/sfx/fx'; os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(41)
NOTE=dict(C=0,Cs=1,D=2,Ds=3,E=4,F=5,Fs=6,G=7,Gs=8,A=9,As=10,B=11)
def hz(n): return 440*2**((NOTE[n[:-1]]+12*(int(n[-1])+1)-69)/12)
def T(d): return np.arange(int(d*SR))/SR
def env(d,a=.004,k=5.0):
    t=T(d); e=np.minimum(1,t/a)*np.exp(-k*t/d); r=min(len(t),int(.012*SR)); e[-r:]*=np.linspace(1,0,r); return e
def noise(d): return rng.uniform(-1,1,int(d*SR))
def filt(x,f,kind='bandpass'): return sosfilt(butter(2,f,kind,fs=SR,output='sos'),x)
def tone(f,d,k=5,a=.004,h=((1,1),)):
    t=T(d); return sum(g*np.sin(2*np.pi*f*m*t) for m,g in h)*env(d,a,k)
def bell(n,d=1.0,k=6):
    f=hz(n); t=T(d)
    return sum(g*np.sin(2*np.pi*f*m*t)*np.exp(-k*dk*t/d) for m,g,dk in ((1,1,1),(2.0,.45,1.4),(3.01,.22,2),(4.17,.12,3),(5.43,.07,4)))*env(d,.002,1.5)
def pluck(n,d=.3): return tone(hz(n),d,7,.002,((1,1),(2,.35),(3,.15),(4,.06)))
def sweep(f0,f1,d,shape='saw'):
    t=T(d); ph=np.cumsum(f0*(f1/f0)**(t/d))/SR
    return 2*(ph%1)-1 if shape=='saw' else np.sin(2*np.pi*ph)
def whoosh(f0,f1,d,peak=.6,q=.55):
    x=noise(d); out=np.zeros_like(x); n=512; w=np.hanning(n)
    for i in range(0,len(x)-n,n//2):
        fc=f0*(f1/f0)**(i/len(x)); out[i:i+n]+=filt(x[i:i+n]*w,[fc*(1-q),min(fc*(1+q),20000)])
    p=np.linspace(0,1,len(x)); return out*np.where(p<peak,(p/peak)**2,((1-p)/(1-peak))**1.5)
def thump(f=110,d=.3,drop=.4): return np.tanh(2*sweep(f,f*drop,d,'sin')*env(d,.002,6))
def snap(d=.07,lo=1800,hi=9000): return filt(noise(d),[lo,hi])*env(d,.0008,8)
def paper(d=.16,lo=900,hi=6500):
    x=filt(noise(d),[lo,hi]); g=np.repeat(rng.uniform(.25,1,int(d*400)+1),SR//400+1)[:len(x)]; return x*g*np.sin(np.pi*np.linspace(0,1,len(x)))**1.3
def shimmer(d=1.2,n=28,notes=('G6','A6','B6','D7','E7'),g=.25):
    out=np.zeros(int(d*SR))
    for i in range(n):
        s=bell(notes[rng.integers(len(notes))],.22,7)*g*rng.uniform(.4,1); p=int(rng.uniform(0,max(.01,d-.23))*SR); out[p:p+len(s)]+=s
    return out*np.linspace(1,.2,len(out))
def brass(notes,d,a=.02,k=2.2,cut=3200):
    t=T(d); x=np.zeros_like(t)
    for n in notes:
        for det in (.996,1,1.005): x+=2*((hz(n)*det*t+rng.random())%1)-1
    return filt(x/len(notes),cut,'lowpass')*env(d,a,k)
def choir(notes,d,a=.35):
    t=T(d); x=np.zeros_like(t)
    for n in notes:
        for det in (-.006,-.002,.003,.007):
            vib=1+.004*np.sin(2*np.pi*(5+det*100)*t); x+=2*(np.cumsum(hz(n)*(1+det)*vib)/SR%1)-1
    y=filt(x,[500,1000])+.7*filt(x,[1000,1500])+.35*filt(x,[2400,3200])
    e=np.minimum(1,t/a)*np.minimum(1,(d-t)/(d*.45)); return y*e/len(notes)
def shatter(d=.8):
    out=snap(.2,2500,12000); out=np.pad(out,(0,int(d*SR)-len(out)))
    for i in range(45):
        s=tone(rng.uniform(2500,8000),rng.uniform(.03,.16),6,.0005)*rng.uniform(.08,.3); p=int(rng.exponential(.09)*SR)
        if p+len(s)<len(out): out[p:p+len(s)]+=s
    return out
def mix(*parts):
    """(mulai_detik, sinyal, gain)"""
    n=max(int(s*SR)+len(x) for s,x,g in parts); out=np.zeros(n)
    for s,x,g in parts:
        i=int(s*SR); out[i:i+len(x)]+=g*x/(np.abs(x).max()+1e-9)
    return out
def arp(notes,step,fn=bell,d=.6,at=0,g=.7): return [(at+i*step,fn(n,d),g) for i,n in enumerate(notes)]
def save(name,x,db=-6,rev=0.0,tail=1.2):
    if rev:
        L=[]
        for seed in (1,2):
            r=np.random.default_rng(seed); ir=r.uniform(-1,1,int(tail*SR))*np.exp(-6*T(tail)/tail); ir=filt(ir,6000,'lowpass'); ir/=np.sqrt((ir**2).sum())
            d=np.pad(x,(0,len(ir))); wet=fftconvolve(x,ir)[:len(d)-1]; wet=np.pad(wet,(0,len(d)-len(wet))); L.append(d+rev*wet)
        y=np.stack(L,1)
    else: y=np.stack([x,x],1)
    y=filt(y.T,45,'highpass').T
    y*=10**(db/20)/np.abs(y).max()
    idx=np.where(np.abs(y).max(1)>.0015)[0]; y=y[:idx[-1]+1]; f=min(len(y),600); y[-f:]*=np.linspace(1,0,f)[:,None]
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-b:a','128k',f'{OUT}/{name}.mp3'],input=y.astype(np.float32).tobytes(),check=True)

# ---------- suara sering dipakai: pendek, empuk, 3 variasi supaya telinga tidak lelah ----------
for i,(k,n) in enumerate(zip((1,1.1,.92),('D6','E6','B5')),1):
    save(f'select{i}',mix((0,snap(.035,2000*k,8000),.5),(.002,pluck(n,.12),.55)),-13)
    save(f'draw{i}',mix((0,paper(.17,1100*k,7000),.8),(.11,snap(.05),.35),(.11,pluck(('G5','A5','B5')[i-1],.18),.25)),-10)
    save(f'discard{i}',mix((0,paper(.09,700*k,5000),.6),(.07,snap(.08,700*k,6000),.9),(.07,thump(150*k,.14),.8)),-8)
    save(f'deal{i}',mix((0,paper(.1,1500*k,8000),.8),(.06,snap(.03),.4)),-15)
    save(f'riffle{i}',mix(*[(j*.016,snap(.025,1800*k,8000),.5+.05*j) for j in range(5)]),-17)
save('take_discard',mix((0,paper(.14),.7),*arp(('B5','D6'),.07,pluck,.25,.06,.6)),-9)
save('ui',mix((0,pluck('G5',.09),.7),(0,snap(.02),.25)),-17)
save('arm',mix((0,whoosh(400,2600,.3,.8),.5),(.02,snap(.06),.5),*arp(('G5','B5','D6'),.06,bell,.5,.05,.45)),-9,.12,.6)
save('cancel',mix(*arp(('B5','G5'),.08,pluck,.2,0,.8)),-14)
save('tick',mix((0,tone(1568,.05,7),.8),(0,snap(.015),.4)),-12)
save('tick_last',mix((0,tone(2093,.07,6),.9),(0,thump(180,.1),.5)),-8)
# Alarm timer: dua nada bergantian, lebih tajam & mendesak dari tick (dipakai saat sisa waktu <= 5 detik)
_b=lambda f:tone(f,.11,4,.003,((1,1),(3,.3),(5,.15)))
save('alarm',mix((0,_b(1320),.9),(.13,_b(990),.9),(.27,_b(1320),.9),(.40,_b(990),.9)),-5)
# ---------- gacha: antisipasi -> sobek -> pilih -> reveal bertingkat ----------
save('gacha_royal',mix(*arp(('G5','B5','D6','G6'),.075,bell,.9),(.28,shimmer(.7,12),.35),(0,whoosh(500,5000,.4,.75),.4)),-6,.25)
save('gacha_ace',mix((0,whoosh(150,7000,.95,.92),.7),(0,sweep(98,392,.9,'sin')*np.linspace(0,1,int(.9*SR))**2,.5),(.9,thump(90,.6),1),(.9,brass(('G3','D4','G4','B4'),1.1),.7),*arp(('D6','G6','B6','D7'),.07,bell,1.1,.9,.55),(.95,shimmer(1.2,30),.4)),-2,.3,1.6)
save('gacha_tear',mix((0,paper(.3,1200,9000),1),(0,whoosh(900,5000,.3,.4),.6),(.2,thump(130,.2),.6)),-7,.08,.5)
save('gacha_tear_ace',mix((0,paper(.4,900,9000),1),(0,whoosh(600,7000,.45,.5),.7),(.26,thump(80,.5),.9),(.26,shimmer(.8,22),.45)),-4,.2,.9)
save('gacha_deal',mix(*[(i*.11,paper(.12,1500,8000),.7) for i in range(3)],*arp(('G5','A5','B5'),.11,pluck,.2,.06,.4)),-9)
save('gacha_select',mix((0,snap(.06),.7),(0,thump(160,.15),.6),(.01,bell('D6',.45),.55)),-7,.1,.5)
rise=sweep(196,1568,.38,'sin')*np.linspace(0,1,int(.38*SR))**2
save('gacha_charge',mix((0,rise,.6),(0,whoosh(400,8000,.4,.95),.7),*[(t,snap(.025),.4) for t in (0,.11,.19,.25,.29,.32,.345)]),-6)
save('reveal_common',mix((0,paper(.1),.4),*arp(('G5','B5'),.08,bell,.6,.02)),-8,.15,.7)
save('reveal_rare',mix((0,thump(120,.25),.6),*arp(('G5','B5','D6','G6'),.07,bell,.9),(.2,shimmer(.6,10),.3)),-6,.25,1)
save('reveal_epic',mix((0,thump(95,.5),.9),(0,brass(('E3','B3','E4','G4'),.45,.01,2),.6),(.3,brass(('G3','D4','G4','B4'),1.0),.75),*arp(('B5','D6','G6','B6'),.06,bell,1.0,.3,.5),(.35,shimmer(1.1,26),.4)),-3,.28,1.5)
fan=[(0,('G3','D4','G4'),.16),(.17,('G3','D4','G4'),.13),(.31,('C4','E4','G4','C5'),.3),(.62,('D4','Fs4','A4','D5'),.3),(.93,('G3','D4','G4','B4','D5','G5'),1.6)]
save('reveal_legendary',mix((0,thump(70,.7),1),*[(s,brass(n,d,.015,1.6,4200),.75) for s,n,d in fan],(.93,thump(65,.8),.9),*arp(('G5','B5','D6','G6','B6','D7'),.07,bell,1.3,.93,.4),(.9,shimmer(1.9,55),.45)),-1,.3,1.8)
save('reveal_mythic',mix((0,thump(55,1.1),1),(0,shatter(.9),.4),(0,choir(('G3','D4','G4','B4'),3.4,.5),.8),*[(s+.15,brass(n,d,.015,1.6,4800),.6) for s,n,d in fan],*arp(('G5','A5','B5','D6','E6','G6','A6','B6','D7','E7','G7'),.065,bell,1.4,.9,.35),(1.08,thump(60,1),1),(1.1,shimmer(2.5,90),.55)),-1,.4,2.6)
save('gacha_glide',mix((0,whoosh(700,4200,.9,.55),1),(.1,shimmer(.8,14),.3)),-11,.15,.8)
save('gacha_equip',mix((0,thump(140,.22),.9),(0,snap(.05,1000,7000),.7),*arp(('D6','G6'),.07,bell,.7,.03,.6)),-6,.18,.8)
save('other_got',mix(*arp(('D6','B5','D6'),.08,bell,.45,0,.7)),-13,.15,.6)
# ---------- kartu skill dilepas: 1) hentakan sesuai tingkat  2) proyektil  3) dampak sesuai skill ----------
slam=[(0,snap(.07,1200,9000),.8),(.01,thump(150,.2),.8),(0,whoosh(3000,600,.25,.15),.5)]
save('cast_common',mix(*slam,(.02,pluck('D6',.25),.3)),-7,.08,.4)
save('cast_rare',mix(*slam,*arp(('D5','G5','B5'),.05,bell,.6,.03,.45)),-5,.18,.8)
save('cast_epic',mix(*slam,(0,thump(75,.6),.9),(.04,brass(('E3','B3','G4'),.6,.01,2.5),.6),(.05,shimmer(.6,12),.35)),-3,.25,1.2)
save('cast_legendary',mix(*slam,(0,thump(60,.9),1),(.03,brass(('G3','D4','G4','B4'),.9,.01,2),.8),(.05,shimmer(1.1,30),.45)),-2,.32,1.6)
# Mythic: Royal Divine — hentakan rendah, paduan suara sakral, brass kerajaan, resonansi magis.
save('cast_mythic',mix((0,thump(48,.72),1),(0,whoosh(90,5200,.82,.9),.58),(0,choir(('G3','D4','G4','B4','D5'),1.9,.42),.78),(.18,brass(('G2','D3','G3','B3'),.58,.015,1.7,4200),.78),(.68,brass(('C3','G3','C4','E4','G4'),.68,.02,1.8,4600),.72),(1.18,brass(('D3','A3','D4','Fs4','A4'),.7,.02,1.8,4800),.68),*arp(('G5','B5','D6','G6','B6','D7'),.075,bell,.82,.74,.42),(.92,shimmer(.9,32),.38),(1.12,thump(52,.55),.8)),-1,.3,.55)
save('fly',mix((0,whoosh(500,3800,.56,.93),1),(0,sweep(300,900,.54,'sin')*np.linspace(0,1,int(.54*SR))**2,.25)),-8)
hit=(0,thump(120,.3),.8)
save('hit_shield',mix(hit,*arp(('G5','D6','G6','B6'),.045,bell,1.0,.02,.6),(0,whoosh(300,3000,.6,.4),.45),(0,tone(hz('G3'),.9,3,.08,((1,1),(1.5,.6),(2,.3))),.5)),-4,.3,1.2)
save('hit_peek',mix((0,sweep(400,1200,.7,'sin')*(1+np.sin(2*np.pi*9*T(.7)))/2*env(.7,.15,2),.6),*arp(('E6','Fs6','B6'),.14,bell,.7,.05,.4),(0,whoosh(2000,7000,.8,.6),.3)),-6,.4,1.4)
save('hit_skip',mix((0,thump(100,.35),1),(0,snap(.12,600,5000),.8),(0,tone(233,.3,3,.002,((1,1),(2.76,.6),(5.4,.3))),.6),(.16,thump(80,.3),.9),(.16,snap(.08,900,6000),.6)),-4,.15,.7)
rv=mix((0,whoosh(300,4000,.55,.8),.8),(.4,whoosh(4000,300,.55,.2),.8),*arp(('D6','B5','G5','E5'),.07,pluck,.3,.05,.5),*arp(('E5','G5','B5','D6','G6'),.07,pluck,.35,.55,.55))
save('hit_reverse',rv,-4,.2,.9)
save('hit_impostor',mix(hit,*arp(('B5','As5','B5','Fs5'),.1,pluck,.25,.05,.6),(.0,paper(.18),.6),(.14,paper(.18),.6),(.45,sweep(700,230,.3)*env(.3,.01,3),.2),*arp(('G5','D6'),.07,bell,.6,.62,.45)),-5,.2,.9)
save('hit_thief',mix((0,whoosh(6000,700,.22,.3),1),(.06,snap(.04,3000,11000),.8),(.14,paper(.14),.7),*[(.2+i*.055,bell(n,.25),.45) for i,n in enumerate(('B6','E7','D7','B6','E7'))],(.52,pluck('G3',.25),.6),(.66,pluck('D4',.25),.6)),-5,.15,.7)
save('hit_wizard',mix((0,whoosh(500,8000,.8,.7),.5),*arp(('G5','A5','B5','D6','E6','G6','A6','B6','D7'),.055,bell,.7,0,.45),(.5,thump(130,.3),.6),(.5,shimmer(1.0,30),.55)),-4,.35,1.4)
t=T(1.6); growl=np.tanh(3*(sweep(70,48,1.6)+sweep(74.2,51,1.6)))*np.minimum(1,t/.1)*np.minimum(1,(1.6-t)/.5)*(1+.5*np.sin(2*np.pi*23*t))
laugh=mix(*[(i*.13,filt(sweep(230-i*18,180-i*18,.1),[350,1300])*env(.1,.01,3),.8) for i in range(5)])
save('hit_devil',mix((0,thump(55,1.0),1),(0,filt(growl,900,'lowpass'),.8),(0,brass(('E3','As3','E4'),1.2,.02,2,1800),.6),(.35,laugh,.6),*[(.2+i*.09,paper(.12),.45) for i in range(8)]),-2,.3,1.6)
save('hit_god',mix((0,thump(60,1.2),.9),(0,choir(('G3','D4','G4','B4','D5'),3.0,.25),1),(0,shimmer(1.8,45),.4),(0,bell('G4',2.0,4),.5),*arp(('D6','E6','G6','B6'),.16,bell,.9,1.5,.65)),-2,.4,2.4)
save('hit_honesty',mix(hit,(0,bell('D5',1.6,4),.8),(0,bell('G4',1.6,4),.6),*[(.1+i*.08,bell(n,.4),.4) for i,n in enumerate(('G6','A6','B6','D7','E7'))],(.5,paper(.25),.5)),-4,.3,1.4)
save('blocked',mix((0,thump(100,.3),1),(0,tone(520,.5,4,.001,((1,1),(2.32,.7),(3.85,.5),(6.1,.25))),.8),(.07,shatter(.9),.9),(.38,sweep(392,185,.35,'sin')*env(.35,.01,2.5),.35)),-3,.22,1)
save('shatter',shatter(.9),-7,.2,1)
save('targeted',mix((0,brass(('E4','As4'),.16,.005,2),.8),(.19,brass(('E4','As4'),.3,.005,3),.9),(0,thump(70,.5),.7)),-6,.15,.6)
# ---------- akhir ronde ----------
save('knock',mix((0,thump(100,.3),1),(0,snap(.08,500,4000),.7),(.22,thump(85,.45),1),(.22,snap(.1,500,4000),.7)),-4,.2,.9)
save('reach41',mix(*arp(('G5','B5','D6','G6'),.09,bell,1.0),(.36,brass(('G3','D4','B4','G5'),.9),.65),(.36,thump(85,.5),.8),(.4,shimmer(1.2,32),.45)),-2,.3,1.5)
ticks=[(.5+.9*(i/14)**1.6,pluck(n,.09),.3) for i,n in enumerate(['G5','A5','B5','D6','E6','G6','A6','B6','D7','E7','D7','E7','G7','G7'])]
vic=mix((0,thump(80,.5),.8),*[(s,brass(n,d,.015,1.8,4000),.7) for s,n,d in fan],*ticks,(1.4,bell('G6',1.4),.55),(1.4,shimmer(1.6,40),.4))
save('victory',vic,-2,.28,1.6)
save('victory41',mix((0,vic,1),(.93,choir(('G4','B4','D5','G5'),2.6,.2),.55),*arp(('G6','B6','D7','G7'),.1,bell,1.4,1.7,.4),(1.5,thump(60,.9),.8),(1.8,shimmer(2.0,70),.45)),-1,.35,2.2)
save('defeat',mix(*arp(('D5','B4','G4'),.22,pluck,.5,0,.7),(.66,brass(('E3','G3','B3'),.9,.08,2,1400),.6),(1.3,bell('D5',1.0),.35),(1.45,bell('G5',1.2),.4),*ticks),-7,.25,1.3)
print(len(os.listdir(OUT)),'file')
