#pragma once
#include "geometry.hpp"

namespace jf {
// A small set of local supports in the same skull space as FacialForm.
// The centre and the three radii are fixed for each actor. Each control
// translates a volume in millimetres, affecting all embedded surfaces.
// Support and its first two derivatives go to zero at the boundary.
struct FacialCage {
    static constexpr int count=32;
    struct Node {V center,radius;};
    using Layout=std::array<Node,count>;
    static Layout rig(bool m){
        float x=m?19.9f:14.f,y=m?-33.f:-29.f;
        float base=m?-47.f:-42.f,ear=m?-48:-35,chin=m?-109:-92;
        float n=m?10.f:7.1f;
        return {{
            // Canthi
            {{-50,2,62},{34,29,38}},{{-16,-2,72},{29,27,39}},
            {{16,-2,72},{29,27,39}},{{50,2,62},{34,29,38}},
            // Left and right ala, tip, septum and the two undercuts
            {{-x,y-2,86},{23,21,30}},{{x,y-2,86},{23,21,30}},
            {{0,y,m?106.f:100.f},{26,23,29}},{{0,base,92},{20,18,26}},
            {{-n,y-7,93},{15,15,23}},{{n,y-7,93},{15,15,23}},
            // Zygoma and pinnae
            {{-57,-28,47},{57,54,68}},{{57,-28,47},{57,54,68}},
            {{-81,8,-14},{39,48,44}},{{-74,ear,-5},{37,53,42}},
            {{81,8,-14},{39,48,44}},{{74,ear,-5},{37,53,42}},
            // Jaw, chin and orbit
            {{0,chin,67},{57,41,63}},
            {{-51,chin+24,25},{52,56,72}},{{51,chin+24,25},{52,56,72}},
            {{-24,chin+7,59},{35,37,47}},{{24,chin+7,59},{35,37,47}},
            {{-32,1,72},{30,33,42}},{{32,1,72},{30,33,42}},
            {{0,-13,87},{28,42,39}},
            // Mouth corners, philtrum, brows and the mental pad
            {{-24,base-16,78},{34,34,48}},{{24,base-16,78},{34,34,48}},
            {{0,base-10,87},{31,23,36}},
            {{-14,25,72},{26,28,39}},{{-49,24,57},{33,32,44}},
            {{14,25,72},{26,28,39}},{{49,24,57},{33,32,44}},
            {{0,chin+14,78},{47,29,51}}
        }};
    }
    struct Support {V centre,inverse,offset;};
    std::array<Support,count> controls;
    int active=0;
    void set(bool male,const float* values){
        active=0;
        auto schema=rig(male);
        for(auto [centre,r]:schema){
            V dir{values[0],values[1],values[2]};
            values+=3;
            if(dot(dir,dir)>0)controls[active++]={centre,1.f/(r*r),dir};
        }
    }
    V at(V p,V* normal=nullptr)const{
        V delta{},i=X,j=Y,k=Z;
        for(int u=0;u<active;u++){
            auto& a=controls[u];
            V d=p-a.centre,h=d*a.inverse;
            float w=1-dot(d,h);
            if(w<=0)continue;
            delta+=a.offset*(w*w*w);
            if(normal){
                V grad=h*(-6*w*w);
                i+=a.offset*grad.x;
                j+=a.offset*grad.y;
                k+=a.offset*grad.z;
            }
        }
        if(normal){
            V n=*normal;
            *normal=unit(n.x*cross(j,k)+n.y*cross(k,i)+n.z*cross(i,j),n);
        }
        return p+delta;
    }
    void apply(Mesh& mesh,size_t start)const{
        auto frame=mesh.f;
        float scale=1.f/dot(frame.x,frame.x);
        for(size_t t=start;t<mesh.v.size();t++){
            auto& a=mesh.v[t];
            V p=frame.local(a.p.xyz)*scale;
            V n{dot(a.n.xyz,frame.x),dot(a.n.xyz,frame.y),dot(a.n.xyz,frame.z)};
            a.p.xyz=frame.at(at(p,&n));
            a.n.xyz=frame.normal(n);
        }
    }
};
} // namespace jf
