#pragma once
#include "../handle-mesh.hpp"
#include "../hands.hpp"
#include "../wardrobe.hpp"

namespace jf::curtain {
// Test the actual pad meshes, including the change of side on the
// return. Sample between exposures before the door can sweep through
// a fingertip. Measure in hinge space, in millimetres.
inline bool verifyDoor(const Take& take){
    Mesh mesh,skin;
    mesh.charted=true;
    Interior(mesh).door(0);
    Frame pivot=entranceHinge(0);
    fixtures::Handle inside(mesh,pivot,V{802,917,31}),outside(mesh,pivot,V{802,917,-86});
    auto panel=[](V q){
        V d=simd_abs(q-V{450,1025,-28})-V{443.5f,1017,21.5f};
        return len(simd_max(d,V{}))+fminf(0,fmaxf(d.x,fmaxf(d.y,d.z)))-6;
    };
    auto lock=[](V v){
        float d=hypotf(v.x-802,v.y-917);
        float z=fmaxf(v.z,-55-v.z);
        if(z<0)return 99.f;
        return fminf(fmaxf(d-43,z-28),fmaxf(d-29,z-51));
    };
    float contact=0,clearance=99,elbow=0,bend=0,pass=1e6f;
    int holds=0,pulls=0;
    vector<V> before;
    Frame previous;
    for(int i=46;i<=260;i++){
        auto& a=take.frames.at(i);
        auto& p=a.actor[FELIX];
        Frame leaf=entranceHinge(a.door);
        auto& b=p.bone;
        float width=len(b[UPPER_L].o-b[UPPER_R].o)/334;
        Head face(FELIX,p.e);
        if(i>=94&&i<=155){
            // The other sleeve, and then the fingertips, pass the latch.
            skin.reset();
            Costume(skin,FELIX,p).limb(b[UPPER_R].o,b[ELBOW_R].o,b[WRIST_R].o,-1,true);
            Hand(skin,p,face,width,1).build();
            for(auto& v:skin.v)pass=fminf(pass,panel(leaf.local(v.p.xyz)));
        }
        skin.reset();
        Hand hand(skin,p,face,width,0);
        elbow=fmaxf(elbow,len(hand.elbow-take.frames[i-1].actor[FELIX].bone[ELBOW_L].o));
        bend=fmaxf(bend,acosf(std::clamp(dot(hand.fore,hand.palm.z),-1.f,1.f))/deg);
        hand.sweep();hand.web();
        size_t end[7]={skin.v.size()};
        for(int j=0;j<5;j++){
            hand.finger(j);end[1+j]=skin.v.size();
        }
        hand.knuckles();end[6]=skin.v.size();
        if(!before.empty()&&before.size()!=skin.v.size())return false;
        bool pull=i>=68&&i<=72,hold=i>=166&&i<=230;
        pulls+=pull;holds+=hold;
        for(int f=before.empty()?8:1;f<=8;f++){
            float u=f*.125f;
            Frame door=shortTurn(previous,leaf,u);
            size_t k=0;
            for(int piece=0;piece<7;piece++){
                float pad=99;
                for(;k<end[piece];k++){
                    V next=skin.v[k].p.xyz;
                    V q=door.local(f==8?next:mix(before[k],next,u));
                    float wood=panel(q),lever=inside(q);
                    clearance=std::min({clearance,wood,lever,outside(q),lock(q)});
                    pad=fminf(pad,pull?lever:wood);
                }
                if(f==8&&piece>=1&&piece<=5&&(pull||hold))
                    contact=fmaxf(contact,fabsf(pad));
            }
        }
        previous=leaf;
        before.resize(skin.v.size());
        for(size_t k=0;k<skin.v.size();k++)before[k]=skin.v[k].p.xyz;
    }
    printf("Door pull %d, hold %d. Largest pad error %.3f, minimum clearance at 240 Hz %.3f, "
           "other arm %.2f mm. Elbow step %.2f mm, wrist bend %.2f degrees.\n",
           pulls,holds,contact,clearance,pass,elbow,bend);
    return pulls==5&&holds==65&&contact<.42f&&clearance>-.5f&&pass>20&&elbow<85&&bend<54;
}
} // namespace jf::curtain
