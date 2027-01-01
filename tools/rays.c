#include <math.h>
#include <string.h>
// Small helpers for apache_paint.py: fills triangles and follows rays. Built on the spot with the C compiler.
void rast(int nt,const float*sv,const float*at,int na,int W,int H,float*zb,float*out,int*id,int persp){
 for(int t=0;t<nt;t++){ const float*a=sv+t*9,*b=a+3,*c=a+6; if(persp&&(a[2]<.05f||b[2]<.05f||c[2]<.05f)) continue;
  float ar=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); if(fabsf(ar)<1e-9f) continue;
  int x0=(int)floorf(fminf(a[0],fminf(b[0],c[0]))),x1=(int)ceilf(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=(int)floorf(fminf(a[1],fminf(b[1],c[1]))),y1=(int)ceilf(fmaxf(a[1],fmaxf(b[1],c[1])));
  if(x0<0)x0=0; if(y0<0)y0=0; if(x1>W-1)x1=W-1; if(y1>H-1)y1=H-1;
  for(int y=y0;y<=y1;y++) for(int x=x0;x<=x1;x++){ float px=x+.5f,py=y+.5f; float w0=((b[0]-px)*(c[1]-py)-(b[1]-py)*(c[0]-px))/ar,w1=((c[0]-px)*(a[1]-py)-(c[1]-py)*(a[0]-px))/ar,w2=1-w0-w1; if(w0<-1e-5f||w1<-1e-5f||w2<-1e-5f) continue;
   float z=0; if(persp){ float i0=w0/a[2],i1=w1/b[2],i2=w2/c[2],s=i0+i1+i2; z=1/s; w0=i0*z; w1=i1*z; w2=i2*z; }
   int k=y*W+x; if(persp&&z>=zb[k]) continue; zb[k]=z; id[k]=t; const float*q=at+t*3*na; float*o=out+k*na; for(int j=0;j<na;j++) o[j]=w0*q[j]+w1*q[na+j]+w2*q[2*na+j]; } } }
// A small box tree over triangles, for contact shade: how much of the sky above (or of the solid below) a point sees within a distance.
#include <stdlib.h>
typedef struct{ float lo[3],hi[3]; int a,n; } Box; static Box*B; static int nb; static float*TV; static int*ix; static float*cen; static int ax;
static int cmp(const void*p,const void*q){ float a=cen[*(const int*)p*3+ax],b=cen[*(const int*)q*3+ax]; return a<b?-1:a>b; }
static int make(int s,int n){ int me=nb++; Box*b=B+me; for(int k=0;k<3;k++){ b->lo[k]=1e9; b->hi[k]=-1e9; } for(int i=s;i<s+n;i++) for(int v=0;v<3;v++) for(int k=0;k<3;k++){ float f=TV[ix[i]*9+v*3+k]; if(f<b->lo[k])b->lo[k]=f; if(f>b->hi[k])b->hi[k]=f; }
 if(n<=4){ b->a=s; b->n=n; return me; } int k=0; for(int j=1;j<3;j++) if(b->hi[j]-b->lo[j]>b->hi[k]-b->lo[k]) k=j; ax=k; qsort(ix+s,n,sizeof(int),cmp); make(s,n/2); int r=make(s+n/2,n-n/2); B[me].a=r; B[me].n=0; return me; }
void tree(int nt,const float*v){ free(B);free(TV);free(ix);free(cen); B=malloc(sizeof(Box)*(2*nt+2)); TV=malloc(36L*nt); memcpy(TV,v,36L*nt); ix=malloc(4*nt); cen=malloc(12L*nt); for(int i=0;i<nt;i++){ ix[i]=i; for(int k=0;k<3;k++) cen[i*3+k]=(v[i*9+k]+v[i*9+3+k]+v[i*9+6+k])/3; } nb=0; make(0,nt); }
float hit(const float*o,const float*d,float mx){ int st[64],sp=0; st[sp++]=0; float in[3]; for(int k=0;k<3;k++) in[k]=1/(fabsf(d[k])<1e-9f?1e-9f:d[k]); while(sp){ int i=st[--sp]; const Box*b=B+i; float t0=0,t1=mx; for(int k=0;k<3;k++){ float a=(b->lo[k]-o[k])*in[k],c=(b->hi[k]-o[k])*in[k]; if(a>c){float q=a;a=c;c=q;} if(a>t0)t0=a; if(c<t1)t1=c; } if(t0>t1) continue;
  if(!b->n){ st[sp++]=b->a; st[sp++]=i+1; continue; } for(int j=0;j<b->n;j++){ const float*q=TV+ix[b->a+j]*9; float e[3],f[3],p[3],s[3],r[3]; for(int k=0;k<3;k++){ e[k]=q[3+k]-q[k]; f[k]=q[6+k]-q[k]; s[k]=o[k]-q[k]; } p[0]=d[1]*f[2]-d[2]*f[1]; p[1]=d[2]*f[0]-d[0]*f[2]; p[2]=d[0]*f[1]-d[1]*f[0]; float D=e[0]*p[0]+e[1]*p[1]+e[2]*p[2]; if(fabsf(D)<1e-12f) continue; D=1/D; float u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])*D; if(u<0||u>1) continue; r[0]=s[1]*e[2]-s[2]*e[1]; r[1]=s[2]*e[0]-s[0]*e[2]; r[2]=s[0]*e[1]-s[1]*e[0]; float v=(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])*D; if(v<0||u+v>1) continue; float t=(f[0]*r[0]+f[1]*r[1]+f[2]*r[2])*D; if(t>0&&t<mx) mx=t; } } return mx; }
// P,N: points and normals; dirs: nd unit directions; out: share of open directions, weighted by slope, hits counted less the further away they are
void shade(int n,const float*P,const float*N,int nd,const float*dirs,int per,float mx,float lift,float*out){ unsigned s=1; for(int i=0;i<n;i++){ float w=0,h=0,o[3]; for(int k=0;k<3;k++) o[k]=P[i*3+k]+N[i*3+k]*lift; for(int j=0;j<per;j++){ s=s*1664525u+1013904223u; const float*q=dirs+(s>>8)%nd*3; float c=q[0]*N[i*3]+q[1]*N[i*3+1]+q[2]*N[i*3+2],d[3],g=c<0?-1:1; c*=g; if(c<.04f) continue; for(int k=0;k<3;k++) d[k]=q[k]*g; float t=hit(o,d,mx); w+=c; if(t<mx) h+=c*(1-t/mx*.6f); } out[i]=w>0?1-h/w:1; } }
void sun(int n,const float*P,const float*N,const float*d,float*out){ for(int i=0;i<n;i++){ float o[3]; for(int k=0;k<3;k++) o[k]=P[i*3+k]+N[i*3+k]*.006f; out[i]=hit(o,d,40)<40?0:1; } }
// smooth random values in space
static float lat(int i,int j,int k){ unsigned h=i*374761393u+j*668265263u+k*1440662683u; h=(h^(h>>13))*1274126177u; return ((h^(h>>16))&0xffff)/65535.f; }
void noise(int n,const float*a,const float*b,const float*c,float*o){ for(int q=0;q<n;q++){ float fx=floorf(a[q]),fy=floorf(b[q]),fz=floorf(c[q]),u=a[q]-fx,v=b[q]-fy,w=c[q]-fz; int i=fx,j=fy,k=fz; u=u*u*(3-2*u); v=v*v*(3-2*v); w=w*w*(3-2*w); float r=0; for(int d=0;d<8;d++) r+=lat(i+(d&1),j+(d>>1&1),k+(d>>2))*((d&1)?u:1-u)*((d>>1&1)?v:1-v)*((d>>2)?w:1-w); o[q]=r; } }
