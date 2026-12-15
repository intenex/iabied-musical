#pragma once
#include "geometry.hpp"

namespace jf {
// Each page has its own aspect ratio. XY goes from the lower left to the
// upper right in modelling space. The print shop can replace any page.
enum Page {OFFER,TERMS,SCHOOL,CRAYON,POSTCARD,CHAT,MAIL,ICECREAM,CALENDAR,COOKBOOK,
           PHOTO,SKETCH,FEED,COVER,LATE,VERSO,PEAS,BERRIES,WAFFLES,LANDSCAPE,ADDRESS,KEYCAPS,YEARBOOK,SIBLINGS,INLET,PAGES};
inline Q paperUV(Page page,float u,float v,float extra=0){
    return {u,v,float(page),extra};
}
struct Pair {
    float x,y;
    Pair(float a,float b):x(a),y(b){}
    Pair(P xy):x(xy.x),y(xy.y){}
};
struct Craft {
    Mesh& g;
    Paint honey{0xc28a5c,WOOD,.42},oak{0x815038,WOOD,.47},maple{0xe0ad7a,WOOD,.46},
        walnut{0x503533,WOOD,.39},carbon{0x242330,GLAZE,.38},night{0x1b2436,GLAZE,.26},
        brass{0xd9a368,BRASS,.29},nickel{0xdbdbd5,STEEL,.26},iron{0x4e5360,STEEL,.38},
        white{0xf4ead1,GLAZE,.25},sage{0x487067,GLAZE,.44},teal{0x278c87,GLAZE,.21},
        coral{0xd76144,GLAZE,.28},ochre{0xd39332,GLAZE,.32},ink{0x2a2528,MATTE},
        linen{0xdcd0b4,CLOTH},crock{0xbb6952,MATTE,.68};
    explicit Craft(Mesh& mesh):g(mesh){}
    // Rounded boxes use exact planar spans between tangencies and spherical
    // octants on the corners. Normals and wood grain match across bevels.
    void box(V o,V size,float r,Paint m,int cuts=1){
        V half=size*.5f;
        r=std::clamp(r,0.f,.999f*simd_reduce_min(half));
        V inner=half-r;
        int n=r<.001f?1:1+2*cuts;
        auto grid=[&](float f,float h){
            if(n==1)return h*(2*f-1);
            float k=roundf(f*n);
            return k<=cuts?-h+k/cuts*r:h-(n-k)/cuts*r;
        };
        for(int d=0;d<3;d++)for(float s:{-1.f,1.f}){
            int a=(d+1)%3,b=(d+2)%3;
            if(s<0)std::swap(a,b);
            g.patch(n,n,[&](float u,float v){
                V pos{},norm{};
                pos[d]=s*half[d];pos[a]=grid(u,half[a]);pos[b]=grid(v,half[b]);
                norm[d]=s;
                if(n>1){
                    V near=simd_clamp(pos,-inner,inner);
                    norm=unit(pos-near,norm);pos=near+r*norm;
                }
                V uv=pos+o;
                if(size.y>size.x&&size.y>size.z)uv=uv.yxz;
                else if(size.z>size.x)uv=uv.zxy;
                return Vertex(o+pos,m,four(uv),norm);
            });
        }
    }
    void card(V center,float w,float h,Page page,float value=0){
        g.patch(1,1,[&](float u,float v){
            return Vertex(center+V{w*(u-.5f),h*(v-.5f),0},Paint(0xffffff,value>0?DISPLAY:PRINT,.61),
                          paperUV(page,u,v,value),Z);
        });
    }
    // Profile entries are (radius,height), in bottom-to-top order on
    // the outside, top-to-bottom on the inside. Use repeated points for creases.
    void spin(V o,const vector<Pair>& profile,Paint m,int sides=32){
        int n=int(profile.size())-1;
        g.patch(sides,n,[&](float u,float v){
            int k=int(roundf(v*n));
            auto p=profile[k],a=profile[std::max(0,k-1)],b=profile[std::min(n,k+1)];
            float t=u*tau;
            V radial={sinf(t),0,cosf(t)};
            V pos=o+radial*p.x+Y*p.y;
            V N=unit(radial*(b.y-a.y)-Y*(b.x-a.x),radial);
            return Vertex(pos,m,m.kind==WOOD?four(pos.yxz):Q{u,p.y,p.x,0},N);
        },true);
    }
    void cylinder(V o,float r,float h,Paint m,int n=24,float bevel=1){
        float b=std::min({r*.85f,h*.48f,bevel});
        spin(o,{{0,0},{r-b,0},{r-.25f*b,.25f*b},{r,b},{r,h-b},{r-.25f*b,h-.25f*b},{r-b,h},{0,h}},m,n);
    }
    void band(V o,float radius,float r,Paint paint,int segments=32,int sides=8){
        g.patch(segments,sides,[&](float u,float v){
            float a=u*tau,b=v*tau;
            V d={sinf(a),0,cosf(a)};
            V n=d*cosf(b)+Y*sinf(b);
            return Vertex(o+d*radius+n*r,paint,Q{u*radius*tau,v*tau*r,0,0},n);
        },true);
    }
    void stud(V o,float radius,float height,Paint paint,int sides=18){
        Scope s(g,Frame{o}.turn(X,pi*.5f));
        cylinder({},radius,height,paint,sides,.2f*height);
    }
    void plant(V o,float scale,int variety=0,int seed=410){
        Dice rng{uint32_t(seed)};
        Frame local{o,X*scale,Y*scale,Z*scale};Scope scope(g,local);
        auto pot=variety==1?white:variety==2?teal:crock;
        spin({},{{0,0},{43,0},{47,3},{57,71},{60,71},{62,73},{62,87},{60,89},{54,89},{53,87},{52,71},{0,71}},pot);
        band({0,9,0},48,1.4f,pot.tint(.81f));
        cylinder({0,73,0},52,6,Paint(0x3e2922),24);
        if(!variety){
            // An echeveria. The inner leaves fold almost upright.
            for(int k=0;k<39;k++){
                float p=k/39.f;
                float theta=k*2.39996f+rng.sym()*.082f;
                V rad={cosf(theta),0,sinf(theta)},side=cross(Y,rad);
                float pitch=.1f+p*1.27f+rng.sym()*.1f;
                float L=95-47*p+rng.sym()*7;
                V tip=rad*cosf(pitch)+Y*sinf(pitch),up=cross(tip,side);
                V root=Y*(83+p*37)+rad*(15*(1-p));
                Paint m(mix(rgb(0x365f4e),rgb(0xb4c674),p),LEAF,.46);
                g.patch(10,10,[&](float u,float t){
                    float a=u*tau,f=powf(std::max(0.f,sinf(pi*t)),.53f)*(.75f+t*.65f);
                    float r=(23-13*p)*f;
                    float x=r*sinf(a);
                    float y=r*.47f*cosf(a)+6*f*sq(sinf(a))+9*t*t;
                    V n=unit(side*sinf(a)+up*1.8f*cosf(a)+tip*(t-.5f));
                    return Vertex(root+tip*t*L+side*x+up*y,m.tint(.64f+.47f*t),Q{u,t,0,0},n);
                },true);
            }
        }else{
            for(int k=0;k<19;k++){
                float theta=k*2.4f;
                V d={cosf(theta),0,sinf(theta)},h=cross(Y,d);
                float reach=rng.range(43,178),high=rng.range(105,311);
                V start=Y*78+d*rng.range(2,28),end=start+d*reach+Y*(high*.52f);
                g.curve({four(start,2),four(start+Y*(high*.45f)+d*reach*.21f,1.7),four(end,1)},Paint(0x4f6d35),8,5);
                for(int j=0;j<4;j++){
                    float k=(j+1)*.25f;
                    V root=cat(start,start,start+Y*(high*.45f)+d*reach*.21f,end,k);
                    if(j==3)root=end;
                    float s=j%2?1:-1;
                    V dir=unit(d*.55f+h*.65f*s+Y*rng.range(-.28,.75));
                    auto green=Paint(mix(rgb(0x285c4a),rgb(0x93b55f),rng()),LEAF);
                    g.patch(4,6,[&](float u,float v){
                        float x=u*2-1;
                        V p=root+dir*(67*v)+cross(Y,dir)*(27*x*sinf(pi*v))+Y*(14*sinf(pi*v)+5*fabsf(x));
                        return Vertex(p,green.tint(1-.18f*(1-fabsf(x))),Q{x,v,0,0});
                    });
                }
            }
        }
    }
};
} // namespace jf
