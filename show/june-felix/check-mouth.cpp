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
    size_t total=0,flags=0;
    for(int j=2;j<argc;j++){
        Take take(argv[j]);rehearse(take);
        for(int t=0;t<int(take.frames.size());t+=step)for(int k=0;k<4;k++){
            auto& p=take.at(t).actor[k];
            if(!p.visible)continue;
            total++;
            Head h(Role(k),p.e);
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
                    if(q)for(int ypix=(int)ceilf(fminf(pos.y,prev.y));ypix<=fmaxf(pos.y,prev.y);ypix++){
                        if(ypix<-111||ypix>-30)continue;
                        float z=mix(prev.z,pos.z,ramp(prev.y,pos.y,float(ypix)));
                        surface[i+40][ypix+111]=z;
                    }
                    prev=pos;
                }
            }
            V where[3]{};float depth[3]{};int count[3]{};
            for(auto& vert:m.v){
                auto a=vert.p;
                if(a.y< -110||a.y> -32||fabsf(a.x)>39||a.z<46)continue;
                auto gap=h.lips(a.x);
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
    return flags?1:0;
}
