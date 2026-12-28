import numpy as np
def A(f): q=f*f; return 12194**2*q*q/((q+20.6**2)*np.sqrt((q+107.7**2)*(q+737.9**2))*(q+12194**2))*1.2589
def loud(d,phone):
    S=np.abs(np.fft.rfft(d,65536))**2; f=np.maximum(np.fft.rfftfreq(65536,1/44100),1); W=S*A(f)**2
    if phone: r=(f/450)**2; W*=r*r/(1+r*r)
    return 10*np.log10(W.sum())
