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
    static Layout perimeter(bool m){
        // Upper forehead, temple, outer orbit, cheek, mandible and chin.
        // Each ear also gets separate control over the rim and the lobe.
        Layout result;
        float chin=m?-109.f:-92.f,ear=m?-47.f:-35.f;
        for(int i=0;i<2;i++){
            float s=i?1.f:-1.f;
            Node* p=result.data()+i*15;
            p[0]={{51*s,68,39},{47,51,62}};
            p[1]={{56*s,39,54},{41,42,53}};
            p[2]={{65*s,16,29},{41,46,52}};
            p[3]={{48*s,1,65},{30,26,37}};
            p[4]={{67*s,-17,24},{39,46,48}};
            p[5]={{54*s,-30,54},{34,35,35}};
            p[6]={{61*s,-49,17},{44,51,53}};
            p[7]={{43*s,chin+29,55},{39,39,45}};
            p[8]={{25*s,chin+9,51},{32,31,42}};
            p[9]={{77*s,9,-17},{29,28,32}};
            p[10]={{91*s,-6,-22},{27,32,30}};
            p[11]={{83*s,ear+14,-14},{29,32,32}};
            p[12]={{73*s,ear,-6},{28,31,32}};
            p[13]={{50*s,-14,65},{29,29,38}};
            p[14]={{41*s,24,65},{28,32,37}};
        }
        result[30]={{0,chin-1,63},{40,30,53}};
        result[31]={{0,chin+10,39},{48,36,55}};
        return result;
    }
    struct Support {V centre,inverse,offset;};
    std::array<Support,count> controls;
    int active=0;
    void set(bool male,const float* values){set(rig(male),values);}
    void set(const Layout& schema,const float* values){
        active=0;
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
