// Measure a moving hand against the near faces and edges of the props.
// Use rounded joints and half-segments against conservative solid proxy
// volumes. Actual surfaces, e.g. the page curl, vary from these millimetres.
#include "direction.hpp"
#include "coverage.hpp"
using namespace jf;

namespace {
struct View {
    Frame camera;
    float dx,dy;
    View(Lens l,float aspect):camera(l.frame()){
        dx=.531f*l.width/len(l.eye-l.target);
        dy=dx/aspect;
    }
    bool sees(V v) const {
        V p=camera.local(v);
        return p.z< -12&&fabsf(p.x)<-p.z*dx&&fabsf(p.y)<-p.z*dy;
    }
};
struct Surface {
    const char* name;
    Item item;
    V origin,half;
    Frame model(const Action& a)const{
        Frame f=a.prop[item].model;
        if(item==LAPTOP&&origin.y==107)
            f=f.offset({0,21,-108}).turn(X,a.screen>0?-.35f:1.57f);
        return f.offset(origin);
    }
};
const Surface solids[]={
    {"deck",LAPTOP,{0,7,0},{160,7,115}},
    {"display",LAPTOP,{0,107,0},{160,109,5}},
    {"offer",LETTER,{0,148.5f,0},{105,148.5f,.3f}},
    {"box",BOX,{0,110,0},{180,110,140}},
    {"phone",PHONE,{0,4.5f,0},{37,4.5f,77.5f}},
    {"plate",PLATE,{0,6,0},{88,6,88}},
};
void review(const Take& t){
    Mesh skin;
    Coverage landscape(t,16.f/9),portrait(t,9.f/16);
    for(auto& a:t.frames){
        View wide(landscape.cover(a),16.f/9),tall(portrait.cover(a),9.f/16);
        for(auto& solid:solids){
            if(!a.prop[solid.item].visible)continue;
            Frame plane=solid.model(a);
            for(int j=0;j<4;j++)if(a.actor[j].visible)for(int side=0;side<2;side++){
                auto& p=a.actor[j];
                V w=p.bone[side?WRIST_R:WRIST_L].o,el=p.bone[side?ELBOW_R:ELBOW_L].o;
                if(len(plane.o-w)>440&&len(plane.o-el)>420)continue;
                float finger=0,palm=0,arm=0;
                auto test=[&](V pt,float r,float& worst){
                    V q=simd_abs(plane.local(pt))-solid.half;
                    float d=len(simd_max(q,V{}))+fminf(0,simd_reduce_max(q));
                    if(r-d>worst&&(wide.sees(pt)||tall.sees(pt)))worst=r-d;
                };
                auto& hand=p.finger[side];
                for(auto& digit:hand)for(int k=0;k<4;k++){
                    auto q=digit[k];test(q.xyz,q.w,finger);
                    if(k>0){
                        auto mid=(q+digit[k-1])*.5f;
                        test(mid.xyz,mid.w,finger);
                    }
                }
                float scale=hand[1][0].w/8.61f;
                V knuckles=(hand[1][0].xyz+hand[2][0].xyz)*.5f;
                for(int k=0;k<=6;k++)test(mix(w,knuckles,k/6.f),scale*(k==0?18.f:k<5?14.4f:10),palm);
                for(int k=1;k<=8;k++)test(mix(w,el,k/8.f),scale*(19+11.4f*k/8),arm);
                // A spherical bone envelope can be several mm wider than an
                // oval pad. Resolve close passes against the posed skin, including
                // the thumb web, rounded case corners and protruding camera lenses.
                if(solid.item==PHONE&&len(plane.o-w)<268){
                    skin.reset();
                    Hand grip(skin,p,Head(Role(j),p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,side);
                    grip.sweep();grip.web();
                    size_t first=skin.v.size();
                    for(int k=0;k<5;k++)grip.finger(k);
                    size_t end=skin.v.size();
                    grip.knuckles();
                    const Frame& phone=a.prop[PHONE].model;
                    finger=palm=0;
                    for(size_t u=0;u<skin.v.size();u++){
                        V v=skin.v[u].p.xyz;
                        float overlap=-phoneDistance(phone.local(v));
                        auto& peak=u>=first&&u<end?finger:palm;
                        if(overlap>peak&&(wide.sees(v)||tall.sees(v)))peak=overlap;
                    }
                }
                if(finger+palm+arm>0)printf("%s,%.3f,%d,%d,%s,%.3f,%.3f,%.3f\n",
                    t.id.c_str(),a.time,j,side,solid.name,finger,palm,arm);
            }
        }
    }
}
}
int main(int argc,char** argv){
    try{
        puts("id,t,role,side,prop,finger,palm,arm");
        for(int i=1;i<argc;i++){
            Take t(argv[i]);rehearse(t);review(t);
        }
    }catch(const std::exception& e){fprintf(stderr,"check-props: %s\n",e.what());return 1;}
}
