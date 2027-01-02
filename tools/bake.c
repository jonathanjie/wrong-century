// Carries the fine model over to the plain one's unwrapped sheet, on one processor core in about a minute. Used by abrams.py: gcc -O3 -march=native -ffast-math -o bake bake.c -lm
// bake n lo.bin hi.bin size out : normal map, in exactly the frame three.js builds from position, normal and uv
// bake m lo.bin all.bin size out : worn edges, tight corners, open shade (three numbers a pixel)
// files: int count, then triangles of 3 x (position normal uv) + group and surface, all floats
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <float.h>
typedef struct{float x,y,z;}v3; typedef struct{struct{float p[3],n[3],u[2];}v[3];float g,m;}T;
static inline v3 V(const float*a){return(v3){a[0],a[1],a[2]};} static inline v3 sub(v3 a,v3 b){return(v3){a.x-b.x,a.y-b.y,a.z-b.z};} static inline v3 add(v3 a,v3 b){return(v3){a.x+b.x,a.y+b.y,a.z+b.z};} static inline v3 mul(v3 a,float k){return(v3){a.x*k,a.y*k,a.z*k};} static inline float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline v3 cr(v3 a,v3 b){return(v3){a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};} static inline v3 nrm(v3 a){return mul(a,1/sqrtf(dot(a,a)+1e-30f));}
typedef struct{float lo[3],hi[3];int a,n;}N; static N*nd;static int nn;static T*t;static int*ix;static float(*ce)[3];static int ax;
static int cmp(const void*a,const void*b){float p=ce[*(int*)a][ax],q=ce[*(int*)b][ax];return p<q?-1:p>q;}
static void sel(int a,int b,int k){while(b-a>1){float pv=ce[ix[(a+b)/2]][ax];int i=a,j=b-1;while(i<=j){while(ce[ix[i]][ax]<pv)i++;while(ce[ix[j]][ax]>pv)j--;if(i<=j){int s=ix[i];ix[i]=ix[j];ix[j]=s;i++;j--;}}if(k<=j)b=j+1;else if(k>=i)a=i;else return;}}
static int build(int a,int b){int me=nn++;N q;for(int k=0;k<3;k++){q.lo[k]=1e30;q.hi[k]=-1e30;}float cl[3]={1e30,1e30,1e30},ch[3]={-1e30,-1e30,-1e30};for(int i=a;i<b;i++)for(int k=0;k<3;k++){for(int j=0;j<3;j++){float v=t[ix[i]].v[j].p[k];q.lo[k]=fminf(q.lo[k],v);q.hi[k]=fmaxf(q.hi[k],v);}cl[k]=fminf(cl[k],ce[ix[i]][k]);ch[k]=fmaxf(ch[k],ce[ix[i]][k]);}
 if(b-a<=4){q.a=a;q.n=b-a;nd[me]=q;return me;}int x=0;for(int k=1;k<3;k++)if(ch[k]-cl[k]>ch[x]-cl[x])x=k;ax=x;int m=(a+b)/2;sel(a,b,m);build(a,m);q.a=build(m,b);q.n=0;nd[me]=q;return me;}
static int hit(v3 o,v3 d,float*tm,float g,int front,float*bu,float*bv){int st[64],sp=0,best=-1;st[sp++]=0;v3 r={1/d.x,1/d.y,1/d.z};float far=*tm;
 while(sp){N*q=nd+st[--sp];float a=(q->lo[0]-o.x)*r.x,b=(q->hi[0]-o.x)*r.x,n0=fminf(a,b),f0=fmaxf(a,b);a=(q->lo[1]-o.y)*r.y;b=(q->hi[1]-o.y)*r.y;n0=fmaxf(n0,fminf(a,b));f0=fminf(f0,fmaxf(a,b));a=(q->lo[2]-o.z)*r.z;b=(q->hi[2]-o.z)*r.z;n0=fmaxf(n0,fminf(a,b));f0=fminf(f0,fmaxf(a,b));if(n0>f0||f0<0||n0>far)continue;
  if(!q->n){st[sp++]=q->a;st[sp++]=(int)(q-nd)+1;continue;}
  for(int i=q->a;i<q->a+q->n;i++){T*w=t+ix[i];if(g>=0&&w->g!=g)continue;v3 A=V(w->v[0].p),e1=sub(V(w->v[1].p),A),e2=sub(V(w->v[2].p),A),p=cr(d,e2);float det=dot(e1,p);if(front?det<1e-14f:fabsf(det)<1e-14f)continue;float id=1/det;v3 s=sub(o,A);float u=dot(s,p)*id;if(u<0||u>1)continue;v3 qq=cr(s,e1);float v=dot(d,qq)*id;if(v<0||u+v>1)continue;float z=dot(e2,qq)*id;if(z>0&&z<far){far=z;best=ix[i];*bu=u;*bv=v;}}}
 *tm=far;return best;}
static float L[32][32][32]; static float n3(v3 p){int X=floorf(p.x),Y=floorf(p.y),Z=floorf(p.z);float x=p.x-X,y=p.y-Y,z=p.z-Z;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);
#define Q(a,b,c) L[(X+a)&31][(Y+b)&31][(Z+c)&31]
 return((Q(0,0,0)*(1-x)+Q(1,0,0)*x)*(1-y)+(Q(0,1,0)*(1-x)+Q(1,1,0)*x)*y)*(1-z)+((Q(0,0,1)*(1-x)+Q(1,0,1)*x)*(1-y)+(Q(0,1,1)*(1-x)+Q(1,1,1)*x)*y)*z;}
// grain of each surface, in the order of MATS in shop.py: up to three layers of (bumps per metre, height in metres)
static const float GR[16][6]={{9,.0022,64,.0003},{105,.0019,42,.0017,9,.002},{30,.0034,75,.0014},{55,.0006},{45,.0011},{60,.0016},{60,.0008},{0},{0},{60,.0005},{45,.0015},{50,.0008},{50,.0005},{45,.0008},{0},{55,.0006}};
static float grain(v3 p,int m){float h=0;for(int i=0;i<3;i++)if(GR[m][i*2+1]>0)h+=GR[m][i*2+1]*(n3(mul(p,GR[m][i*2]))-.5f);return h;}
static unsigned rs=1;static float rnd(){rs^=rs<<13;rs^=rs>>17;rs^=rs<<5;return(rs&0xffffff)/16777216.f;}
int main(int c,char**a){int nl,S=atoi(a[4]),mode=a[1][0];FILE*f=fopen(a[2],"rb");fread(&nl,4,1,f);T*lo=malloc(sizeof(T)*(size_t)nl);fread(lo,sizeof(T),nl,f);fclose(f);int n;f=fopen(a[3],"rb");fread(&n,4,1,f);t=malloc(sizeof(T)*(size_t)n);fread(t,sizeof(T),n,f);fclose(f);
 for(int i=0;i<32;i++)for(int j=0;j<32;j++)for(int k=0;k<32;k++){rs=rs*1664525u+1013904223u;L[i][j][k]=(rs>>8&0xffff)/65535.f;}rs=7;
 ix=malloc(4*(size_t)n);ce=malloc(12*(size_t)n);for(int i=0;i<n;i++){ix[i]=i;for(int k=0;k<3;k++)ce[i][k]=(t[i].v[0].p[k]+t[i].v[1].p[k]+t[i].v[2].p[k])/3;}nd=malloc(sizeof(N)*(size_t)n);build(0,n);
 float*o=calloc((size_t)S*S*3,4),*w=calloc((size_t)S*S,4);long miss=0,all=0;int ss=mode=='n'?2:1;
 for(int i=0;i<nl;i++){T*q=lo+i;float X[3],Y[3];for(int k=0;k<3;k++){X[k]=q->v[k].u[0]*S*ss;Y[k]=(1-q->v[k].u[1])*S*ss;}float A=(X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0]);if(fabsf(A)<1e-9f)continue;float sg=1/A,e=.55f*ss/fmaxf(1,sqrtf(fabsf(A)));
  v3 P0=V(q->v[0].p),e1=sub(V(q->v[1].p),P0),e2=sub(V(q->v[2].p),P0),gn=nrm(cr(e1,e2));float u1=q->v[1].u[0]-q->v[0].u[0],u2=q->v[2].u[0]-q->v[0].u[0],w1=q->v[1].u[1]-q->v[0].u[1],w2=q->v[2].u[1]-q->v[0].u[1];
  int x0=fmaxf(0,floorf(fminf(X[0],fminf(X[1],X[2]))-1)),x1=fminf(S*ss-1,ceilf(fmaxf(X[0],fmaxf(X[1],X[2])))),y0=fmaxf(0,floorf(fminf(Y[0],fminf(Y[1],Y[2]))-1)),y1=fminf(S*ss-1,ceilf(fmaxf(Y[0],fmaxf(Y[1],Y[2]))));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f,b=((px-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(py-Y[0]))*sg,d=((X[1]-X[0])*(py-Y[0])-(px-X[0])*(Y[1]-Y[0]))*sg,g=1-b-d;if(b<-e||d<-e||g<-e)continue;float in=b>=0&&d>=0&&g>=0?1:.02f;b=fminf(1,fmaxf(0,b));d=fminf(1-b,fmaxf(0,d));g=1-b-d;v3 P=add(P0,add(mul(e1,b),mul(e2,d))),Nn=nrm(add(mul(V(q->v[0].n),g),add(mul(V(q->v[1].n),b),mul(V(q->v[2].n),d))));float*O=o+3*((size_t)(y/ss)*S+x/ss),*W=w+(size_t)(y/ss)*S+x/ss;all++;
   if(mode=='n'){float bu,bv,tm=.055f;v3 dd=mul(Nn,-1);int h=hit(add(P,mul(Nn,.016f)),dd,&tm,q->g,1,&bu,&bv);v3 R=Nn;int m=q->m;v3 hp=P;if(h<0)miss++;else{T*z=t+h;R=nrm(add(mul(V(z->v[0].n),1-bu-bv),add(mul(V(z->v[1].n),bu),mul(V(z->v[2].n),bv))));m=z->m;hp=sub(add(P,mul(Nn,.016f)),mul(Nn,tm));}
     if(GR[m][1]>0){float E=.0025f,h0=grain(hp,m);v3 gd={(grain(add(hp,(v3){E,0,0}),m)-h0)/E,(grain(add(hp,(v3){0,E,0}),m)-h0)/E,(grain(add(hp,(v3){0,0,E}),m)-h0)/E};gd=sub(gd,mul(R,dot(gd,R)));R=nrm(sub(R,gd));}
     // gradient of u and v across the surface: the frame the game shades in
     v3 p1=cr(e2,Nn),p0=cr(Nn,e1),TT=add(mul(p1,u1),mul(p0,u2)),BB=add(mul(p1,w1),mul(p0,w2));float de=fmaxf(dot(TT,TT),dot(BB,BB));if(dot(cr(e1,e2),Nn)<0){TT=mul(TT,-1);BB=mul(BB,-1);}float k=1/sqrtf(de+1e-30f);TT=mul(TT,k);BB=mul(BB,k);float a11=dot(TT,TT),a12=dot(TT,BB),a22=dot(BB,BB),r1=dot(TT,R),r2=dot(BB,R),D=a11*a22-a12*a12;float mx=0,my=0,mz=dot(R,Nn);if(D>1e-6f){mx=(r1*a22-r2*a12)/D;my=(r2*a11-r1*a12)/D;}mz=fmaxf(mz,.15f);v3 M=nrm((v3){mx,my,mz});O[0]+=M.x*in;O[1]+=M.y*in;O[2]+=M.z*in;W[0]+=in;}
   else{v3 N1=dot(gn,Nn)<0?mul(gn,-1):gn,u=nrm(cr(fabsf(N1.y)<.9f?(v3){0,1,0}:(v3){1,0,0},N1)),v=cr(N1,u),O1=add(P,mul(N1,.0012f));float bu,bv,ed=0,s1=0,s2=0;int K=8,R=16;float j=rnd();for(int k=0;k<K;k++){float an=(k+j)/K*6.28318f,r=.006f+.014f*rnd();v3 pp=add(add(P,mul(N1,.004f)),add(mul(u,cosf(an)*r),mul(v,sinf(an)*r)));float tm=.004f+r*.30f;if(hit(pp,mul(N1,-1),&tm,-1,0,&bu,&bv)<0)ed+=1;}
     j=rnd();for(int k=0;k<R;k++){float an=(k*.618034f+j)*6.28318f,z=(k+rnd())/R,r=sqrtf(z),h=sqrtf(1-z);v3 dd=add(mul(N1,h+.001f),add(mul(u,cosf(an)*r),mul(v,sinf(an)*r)));float tm=.6f;int q1=hit(O1,dd,&tm,-1,0,&bu,&bv);if(q1>=0){s2+=1-tm/.6f*.6f;if(tm<.08f)s1+=1-tm/.08f*.5f;}}
     O[0]+=ed/K*in;O[1]+=(1-s1/R)*in;O[2]+=(1-s2/R)*in;W[0]+=in;}}}
 for(size_t i=0;i<(size_t)S*S;i++)if(w[i]>0)for(int k=0;k<3;k++)o[i*3+k]/=w[i];
 char*fl=malloc((size_t)S*S);for(size_t i=0;i<(size_t)S*S;i++)fl[i]=w[i]>0;for(int p=0;p<8;p++){char*g=malloc((size_t)S*S);memcpy(g,fl,(size_t)S*S);for(int y=1;y<S-1;y++)for(int x=1;x<S-1;x++){size_t i=(size_t)y*S+x;if(fl[i])continue;float s[3]={0},k=0;int D[4]={-1,1,-S,S};for(int q=0;q<4;q++)if(fl[i+D[q]]){for(int z=0;z<3;z++)s[z]+=o[(i+D[q])*3+z];k++;}if(k){for(int z=0;z<3;z++)o[i*3+z]=s[z]/k;g[i]=1;}}memcpy(fl,g,(size_t)S*S);free(g);}
 f=fopen(a[5],"wb");fwrite(o,12,(size_t)S*S,f);fclose(f);printf("%s: %ld samples, missed %.2f%%\n",a[1],all,100.*miss/all);}
