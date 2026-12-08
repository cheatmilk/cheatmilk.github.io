import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter
SR=44100
def t(d): return np.arange(int(SR*d))/SR
def env(n,a=0.005,r=0.3):
    e=np.ones(n); A=int(SR*a); R=min(int(SR*r),n)
    e[:A]=np.linspace(0,1,A); e[-R:]*=np.exp(-np.linspace(0,6,R)); return e
def note(f,d,vol=0.3,typ='bell'):
    x=t(d)
    if typ=='bell': s=np.sin(2*np.pi*f*x)+0.4*np.sin(2*np.pi*2*f*x)*np.exp(-x*6)+0.15*np.sin(2*np.pi*3*f*x)*np.exp(-x*9)
    elif typ=='pluck': s=np.sin(2*np.pi*f*x)*np.exp(-x*7)+0.3*np.sin(2*np.pi*2*f*x)*np.exp(-x*12)
    elif typ=='pad': s=sum(np.sin(2*np.pi*f*k*x+k)/k for k in (1,2,3))*0.5
    elif typ=='bass': s=np.sin(2*np.pi*f*x)+0.2*np.sin(2*np.pi*2*f*x)
    return vol*s*env(len(x),0.01 if typ!='pad' else 0.4, d*0.8 if typ=='pad' else min(d,0.6))
def mix(buf,s,start):
    i=int(start*SR); buf[i:i+len(s)]+=s[:len(buf)-i]
def hz(n): return 440*2**((n-69)/12)
def lp(x,c): b,a=butter(2,c/(SR/2)); return lfilter(b,a,x)
def bloop(d=0.12):  # "glouglou" de lait : sinus qui monte vite
    x=t(d); f=300+900*(x/d)**0.6
    return 0.35*np.sin(2*np.pi*np.cumsum(f)/SR)*env(len(x),0.003,0.08)
def kick():
    x=t(0.25); f=110*np.exp(-x*18)+45
    return 0.7*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-x*9)
def hat():
    x=t(0.05); n=np.random.default_rng(1).standard_normal(len(x))
    return 0.08*(n-lp(n,7000))*np.exp(-x*60)

# 1) Logo sonore (~3,2 s) : 3 gloups de lait + carillon "Cheat-Milk" montant
L=np.zeros(int(SR*3.4))
for i,s in enumerate((0.0,0.16,0.30)): mix(L,bloop(0.11+0.02*i),s)
for i,n in enumerate((72,76,79,84)): mix(L,note(hz(n),1.4,0.28,'bell'),0.55+i*0.14)
mix(L,note(hz(60),2.6,0.18,'pad'),0.55); mix(L,note(hz(64),2.6,0.12,'pad'),0.55); mix(L,note(hz(67),2.6,0.12,'pad'),0.55)
mix(L,note(hz(91),1.2,0.10,'bell'),1.3)  # petite étincelle
logo=L

# 2) Boucle de fond (~30 s, 96 BPM) : lo-fi joyeux, accords C - Am - F - G
bpm=96; b=60/bpm; bars=12; D=bars*4*b
B=np.zeros(int(SR*(D+1)))
chords=[(60,64,67),(57,60,64),(53,57,60),(55,59,62)]
mel=[72,76,79,76, 72,76,74,72, 69,72,77,76, 74,71,74,79]
for bar in range(bars):
    c=chords[bar%4]; t0=bar*4*b
    for n in c: mix(B,note(hz(n),4*b,0.07,'pad'),t0)
    mix(B,note(hz(c[0]-12),2*b,0.22,'bass'),t0); mix(B,note(hz(c[0]-12),2*b,0.18,'bass'),t0+2*b)
    for k in range(4):
        mix(B,kick(),t0+k*b) if k in (0,2) else None
        mix(B,hat(),t0+k*b+b/2)
    if bar>=2:
        for k in range(4): mix(B,note(hz(mel[(bar*4+k)%16]),b*0.9,0.12,'pluck'),t0+k*b)
    if bar%4==3: mix(B,bloop(0.1),t0+3.5*b)
B=B[:int(SR*D)]
fade=int(SR*1.5); B[-fade:]*=np.linspace(1,0,fade); B[:int(SR*0.3)]*=np.linspace(0,1,int(SR*0.3))
def norm(x): return (x/np.max(np.abs(x))*0.89).astype(np.float32)
wavfile.write('/home/claude/son/logo.wav',SR,norm(logo))
wavfile.write('/home/claude/son/boucle.wav',SR,norm(B))
print(len(logo)/SR, len(B)/SR)
