// The camera track follows a fixed patch of each head. Do not attach
// it to either lip or the sampling window would follow the motion away.
#include "direction.hpp"
#include "coverage.hpp"
using namespace jf;

namespace {
struct View {
    Frame basis;
    float x,y,scale;
    View(Lens lens,bool tall):basis(lens.frame()),x(tall?540:960),y(tall?960:540),
        scale(2*x*len(lens.eye-lens.target)/lens.width){}
    V project(V point)const{
        auto v=basis.local(point);
        if(v.z>=-1)return {-1,-1,0};
        float s=scale/(-v.z);
        return {x+s*v.x,y-s*v.y,s};
    }
};
V restingCentre(Role role){
    Head h(role);
    V centre{};
    for(bool top:{false,true}){
        auto v=h.skin(Head::lipAngle(Head::commissureSpans/2),h.mouthY,false,top);
        centre+=h.fitted(v.p.xyz)*.5f;
    }
    return centre-V{0,2.5f,0};
}
void track(const Take& t){
    const char* names[]={"JUNE","FELIX","OKAFOR","ADA"};
    V centre[4];
    for(int j=0;j<4;j++)centre[j]=restingCentre(Role(j));
    Coverage wide(t,16.f/9),tall(t,9.f/16);
    for(int i=0;i<int(t.frames.size());i++){
        const auto& a=t.at(i);
        View views[]={View(wide.cover(a),false),View(tall.cover(a),true)};
        for(int j=0;j<4;j++)if(a.actor[j].visible){
            auto head=a.actor[j].skull(Role(j));
            for(auto& view:views){
                float front=dot(unit(view.basis.o-a.eyes(Role(j))),unit(head.z));
                auto origin=view.project(head.at(centre[j]));
                float factor=origin.z*len(head.x);
                if(front<=.55f||factor<1.89f||factor>=8)continue;
                V east=view.project(head.at(centre[j]+20*X));
                V down=view.project(head.at(centre[j]-20*Y));
                printf("%s,%d,%s,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f\n",
                       view.x>view.y?"landscape":"portrait",i,names[j],
                       origin.x,origin.y,east.x,east.y,down.x,down.y);
            }
        }
    }
}
}
int main(int argc,char** argv){
    try{
        if(argc!=2)throw std::runtime_error("Expected one interlude ID");
        Take take(argv[1]);
        rehearse(take);
        track(take);
    }catch(const std::exception& e){
        fprintf(stderr,"mouth-camera: %s\n",e.what());
        return 1;
    }
}
