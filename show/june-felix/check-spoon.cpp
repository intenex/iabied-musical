// Check both tastes in the freezer scene. Distance is measured vertically
// in the moving spoon frame. A section outside the bowl has no reading.
// Interpolate corresponding skin vertices at 240 Hz between film frames.
#include "direction.hpp"
using namespace jf;

namespace {
struct Bite {
    Frame spoon;
    vector<V> point[4];
    explicit Bite(const Action& a):spoon(a.prop[SPOON].model){
        const auto& p=a.actor[FELIX];
        if(!p.visible||!a.prop[SPOON].visible)throw std::runtime_error("Missing spoon or actor");
        auto skull=p.skull(FELIX);
        Head h(FELIX,p.e);
        h.tissue=p.tissue;
        for(int side=0;side<2;side++)for(int k=0;k<15;k++)for(int u=-140;u<=140;u++){
            float angle=asinf(.25f*u/h.width(h.mouthY));
            float y=h.mouthY+(side?-1:1)*.415f*k;
            point[side].push_back(skull.at(h.skin(angle,y,false,!side).p.xyz));
        }
        Mesh mouth;
        h.oral(mouth);
        for(const auto& v:mouth.v)
            if(int(v.p.w)==ENAMEL)point[v.uv.z>0?2:3].push_back(skull.at(v.p.xyz));
    }
};
// The early tilt during the lift matters as much as the final contact.
// Check the full hand against the flared top while it passes the tub.
void carry(const Take& take){
    float pitch=0,step=0,clear=999;
    for(int i=0;i<=733;i++){
        if(i>11&&i<706)continue;
        const auto& a=take.at(i);
        auto spoon=a.prop[SPOON].model,cup=a.prop[CARTON].model;
        float tilt=asinf(std::clamp(spoon.z.y,-1.f,1.f))/deg;
        if(!std::isfinite(tilt))throw std::runtime_error("Invalid spoon attitude");
        pitch=std::max(pitch,tilt);
        const auto& p=a.actor[FELIX];
        for(int d=0;d<5;d++){
            V tip=p.finger[0][d][3].xyz;
            if(i>0)step=std::max(step,len(tip-take.at(i-1).actor[FELIX].finger[0][d][3].xyz));
            for(auto joint:p.finger[0][d]){
                V q=cup.local(joint.xyz);
                float r=fmaxf(0,hypotf(q.x,q.z)-54);
                clear=std::min(clear,hypotf(r,fmaxf(0,q.y-112))-joint.w);
            }
        }
    }
    fprintf(stderr,"05  spoon pitch %.2f°, fingertip step %.2f mm, carton clearance %.2f mm\n",pitch,step,clear);
    if(pitch>19||step>23.5f||clear<12)throw std::runtime_error("Review spoon carry");
}
void test(const Take& take,int first,int end){
    float worst=99;
    bool seated=false,clear=false;
    Bite a(take.at(first));
    for(int i=first;i<end;i++){
        Bite b(take.at(i+1));
        for(int j=0;j<8;j++){
            float u=j/8.f;
            Frame utensil=shortTurn(a.spoon,b.spoon,u);
            printf("%.3f",i+u);
            bool overlaps=false;
            for(int k=0;k<4;k++){
                if(a.point[k].size()!=b.point[k].size())
                    throw std::runtime_error("Changing oral topology");
                float gap=99;
                for(size_t l=0;l<a.point[k].size();l++){
                    V v=utensil.local(mix(a.point[k][l],b.point[k][l],u));
                    // Same elliptic bowl and rolled rim as Props::spoon.
                    float r2=sq(v.x/18)+sq((v.z-50)/31);
                    if(!std::isfinite(r2)||!std::isfinite(v.y))
                        throw std::runtime_error("Invalid sample");
                    if(r2>1)continue;
                    overlaps=true;
                    float d=(v.y-(11+11*r2))*(k%2?-1:1)-.69f*sqrtf(1-r2);
                    gap=std::min(gap,d);
                }
                if(gap<99)printf(",%.4f",gap);
                else printf(",");
                worst=std::min(worst,gap);
                if(k==1&&gap<.6f)seated=true;
            }
            puts("");
            clear=!overlaps;
        }
        a=std::move(b);
    }
    fprintf(stderr,"05  frames %d–%d  least clearance %.3f mm\n",first,end,worst);
    if(worst<-.1f||!seated||!clear)throw std::runtime_error("Review spoon entry or exit");
}
}
int main(){
    try{
        Take take("05");
        rehearse(take);
        puts("frame,upper,lower,upperTeeth,lowerTeeth");
        test(take,0,11);
        test(take,719,733);
        carry(take);
    }catch(const std::exception& e){
        fprintf(stderr,"check-spoon: %s\n",e.what());
        return 1;
    }
}
