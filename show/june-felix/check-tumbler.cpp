// Compare the rendered surface with the analytic drinking glass. Measure
// every vertex through both lifts, including the pickup and release, with
// the same hand used by the stage. Negative clearance means penetration.
#include "direction.hpp"
using namespace jf;

static void check(const string& id){
    Take take(id);
    rehearse(take);
    int count=int(take.frames.size()),first=count,last=-1;
    auto airborne=[](const Action& a){
        return a.prop[TUMBLER].visible&&a.prop[TUMBLER].model.o.y>633;
    };
    for(int i=0;i<count;i++)if(airborne(take.at(i))){
        first=std::min(first,i);
        last=i;
    }
    if(last<first)throw std::runtime_error("Missing lift in "+id);
    Mesh g;
    for(int i=std::max(0,first-45);i<=std::min(count-1,last+45);i++){
        auto& a=take.at(i);
        auto& cup=a.prop[TUMBLER];
        auto& f=a.actor[FELIX];
        if(!cup.visible||!f.visible)throw std::runtime_error("Missing glass or actor");
        Head head(FELIX,f.e);
        float size=len(f.bone[UPPER_L].o-f.bone[UPPER_R].o)/334.f;
        g.reset();
        Hand hand(g,f,head,size,0);
        hand.sweep();hand.web();
        size_t ends[7]={g.v.size()};
        for(int j=0;j<5;j++){
            hand.finger(j);
            ends[j+1]=g.v.size();
        }
        hand.knuckles();
        ends[6]=g.v.size();
        printf("%s,%d,%d",id.c_str(),i,int(airborne(a)));
        size_t k=0;
        for(auto end:ends){
            float nearest=1e5f;
            for(;k<end;k++){
                V p=cup.model.local(g.v[k].p.xyz);
                // Radius and height match the outer interface in water.metal.
                float side=hypotf(p.x,p.z)-33.5f-5*p.y/115;
                float cap=fmaxf(p.y-115,-p.y);
                float gap=fminf(0,fmaxf(side,cap))+hypotf(fmaxf(0,side),fmaxf(0,cap));
                if(!std::isfinite(gap))throw std::runtime_error("Invalid hand vertex");
                nearest=std::min(nearest,gap);
            }
            printf(",%.4f",nearest);
        }
        puts("");
    }
}
int main(){
    try{
        puts("id,frame,lift,palm,index,middle,ring,little,thumb,knuckles");
        check("01");
        check("13");
    }catch(const std::exception& e){
        fprintf(stderr,"check-tumbler: %s\n",e.what());
        return 1;
    }
}
