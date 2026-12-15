// Reconstruct sagittal sections of the deformed skin on each side
// of the lip split. Compare vertices of the oral meshes against this
// depth field, outside a small band for the lip roll. A sampling test,
// not a guarantee of intersection-free surfaces at subpixel scale.
#include "direction.hpp"
using namespace jf;
int main(int argc,char** argv){
    if(argc<3||atoi(argv[1])<1){
        fprintf(stderr,"Usage: check-mouth FRAME_STEP ID...\n");
        return 2;
    }
    printf("id,frame,role,material,count,z,x,y\n");
    Mesh m;
    int step=atoi(argv[1]);
    size_t total=0,flags=0,seams=0;
    float worst=0;
    for(int j=2;j<argc;j++){
        Take take(argv[j]);rehearse(take);
        for(int t=0;t<int(take.frames.size());t+=step)for(int k=0;k<4;k++){
            auto& p=take.at(t).actor[k];
            if(!p.visible)continue;
            total++;
            Head h(Role(k),p.e);h.tissue=p.tissue;
            m.reset();h.oral(m);
            float surface[81][82]={};
            for(int i=-40;i<=40;i++)for(int band=0;band<=1;band++){
                V prev{};
                for(int q=0;q<=22;q++){
                    float y=mix(h.mouthY,band?-34.f:-107.f,q/22.f);
                    float w0=h.width(y),w1=h.width(h.mouthY);
                    if(fabsf(float(i))>w0)break;
                    float sn=i/w0;
                    for(int a=0;a<3;a++){
                        auto lip=h.lips(w1*sn);
                        float blend=ss(34,0,fabsf(y-h.mouthY))*ss(1.72f,1.03f,lip.q);
                        sn=i/mix(w0,w1,blend);
                    }
                    V pos=h.skin(asinf(sn),y,false,band).p.xyz;
                    // Okafor's beard adds volume in both X and Z. Invert
                    // the lateral change before comparing depths at X.
                    if(h.elder)for(int a=0;a<4;a++){
                        sn=std::clamp(sn+(i-pos.x)/w0,-1.f,1.f);
                        pos=h.skin(asinf(sn),y,false,band).p.xyz;
                    }
                    if(q)for(int ypix=(int)ceilf(fminf(pos.y,prev.y));ypix<=fmaxf(pos.y,prev.y);ypix++){
                        if(ypix<-111||ypix>-30)continue;
                        float z=mix(prev.z,pos.z,ramp(prev.y,pos.y,float(ypix)));
                        surface[i+40][ypix+111]=z;
                    }
                    prev=pos;
                }
            }
            V where[3]{};float depth[3]{};int count[3]{};
            // Cache the inverse at the lip edge on an eighth-mm grid.
            float restX[641]{};
            if(h.elder)for(int u=0;u<=640;u++){
                float x=(u-320)/8.f,w=h.width(h.mouthY),sn=x/w;
                for(int step=0;step<4;step++){
                    V v=h.skin(asinf(sn),h.mouthY,false,true).p.xyz;
                    sn+=(x-v.x)/w;
                }
                restX[u]=sn*w;
            }
            for(auto& vert:m.v){
                auto a=vert.p;
                if(a.y< -110||a.y> -32||fabsf(a.x)>39||a.z<46)continue;
                auto gap=h.lips(a.x);
                if(h.elder){
                    float u=a.x*8+320;
                    int j=int(u);
                    gap=h.lips(mix(restX[j],restX[j+1],u-j));
                }
                if(vert.uv.z==-8&&vert.uv.w==0&&h.lips(a.x).q<=1){
                    int i=lroundf(vert.uv.x*(Head::commissureSpans/108.f));
                    float angle=Head::lipAngle(i);
                    float err=std::min(len(a.xyz-h.skin(angle,h.mouthY,false,false).p.xyz),
                                       len(a.xyz-h.skin(angle,h.mouthY,false,true).p.xyz));
                    worst=std::max(worst,err);seams++;
                }
                if(a.y>=gap.low-1.4f&&a.y<=gap.top+1.4f)continue;
                float d=surface[40+lroundf(a.x)][111+lroundf(a.y)];
                if(d<=0)continue;
                float overlap=a.z-d;
                int index=int(a.w)==ENAMEL?0:int(a.w)==LIP?1:2;
                if(overlap>.09f){
                    count[index]++;
                    if(overlap>depth[index]){depth[index]=overlap;where[index]=a.xyz;}
                }
            }
            for(int n=0;n<3;n++)if(count[n]){
                flags++;
                printf("%s,%d,%d,%d,%d,%.3f,%.2f,%.2f\n",argv[j],t,k,n,count[n],depth[n],where[n].x,where[n].y);
            }
        }
    }
    fprintf(stderr,"Oral geometry   %zu visible poses   %zu flags\n",total,flags);
    fprintf(stderr,"Lip boundary   %zu samples   maximum drift %.6f mm\n",seams,worst);
    return flags||!seams||worst>.001f?1:0;
}
