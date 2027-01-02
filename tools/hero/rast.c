#include <math.h>
#include <stdlib.h>
#include <string.h>
/* clip-space xyz already projected: x,y in pixels, z depth (bigger = farther). Interpolates nattr attributes perspective-less-correct using 1/w. */
void rast(int W,int H,int nt,const int*T,const float*P,const float*iw,int na,const float*A,float*Z,float*O,int*ID){
 for(int t=0;t<nt;t++){int a=T[t*3],b=T[t*3+1],c=T[t*3+2];float x0=P[a*3],y0=P[a*3+1],x1=P[b*3],y1=P[b*3+1],x2=P[c*3],y2=P[c*3+1];if(iw[a]<=0||iw[b]<=0||iw[c]<=0)continue;
  float d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(d)<1e-9)continue;float mnx=fminf(x0,fminf(x1,x2)),mxx=fmaxf(x0,fmaxf(x1,x2)),mny=fminf(y0,fminf(y1,y2)),mxy=fmaxf(y0,fmaxf(y1,y2));
  int ax=(int)fmaxf(0,floorf(mnx)),bx=(int)fminf(W-1,ceilf(mxx)),ay=(int)fmaxf(0,floorf(mny)),by=(int)fminf(H-1,ceilf(mxy));
  for(int y=ay;y<=by;y++)for(int x=ax;x<=bx;x++){float px=x+.5f,py=y+.5f;float w1=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/d,w2=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/d,w0=1-w1-w2;if(w0<-1e-5f||w1<-1e-5f||w2<-1e-5f)continue;
   float q=w0*iw[a]+w1*iw[b]+w2*iw[c],z=1/q;int i=y*W+x;if(z<Z[i]){Z[i]=z;ID[i]=t;for(int k=0;k<na;k++)O[i*na+k]=(w0*iw[a]*A[a*na+k]+w1*iw[b]*A[b*na+k]+w2*iw[c]*A[c*na+k])*z;}}}}
