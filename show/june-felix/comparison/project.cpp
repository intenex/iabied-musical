// Project the fitted lips, eye line, palms and pinch points of each visible
// actor in both cameras. Run with the same take cache and cast as the film.
#include "../direction.hpp"
#include "../coverage.hpp"
#if JF_CURTAIN
#include "../curtain/call.hpp"
#endif

using namespace jf;
namespace {
struct View {
    Frame basis;
    float x, y, scale;
    View(Lens lens, bool tall):
        basis(lens.frame()), x(tall?540:960), y(tall?960:540),
        scale(2*x*len(lens.eye-lens.target)/lens.width){}
    void print(V world) const {
        V p=basis.local(world);
        if(p.z>=-1){
            printf(",-10000,-10000,0");
            return;
        }
        const float k=scale/(-p.z);
        printf(",%.3f,%.3f,%.5f",x+p.x*k,y-p.y*k,k);
    }
};

void record(const string& id){
    Take take(id);
    if(take.fps!=30)throw std::runtime_error("Review requires a 30 fps take");
#if JF_CURTAIN
    if(id!="20")throw std::runtime_error("Expected the curtain call");
    using Camera=curtain::Call::Camera;
    curtain::Call::prepare(take);
#else
    if(id=="20")throw std::runtime_error("Compile with JF_CURTAIN for the curtain call");
    using Camera=Coverage;
    rehearse(take);
#endif
    Camera wide(take,16.f/9),tall(take,9.f/16);
    int i=0;
    for(const auto& a:take.frames){
        const View views[]={View(wide.cover(a),false),View(tall.cover(a),true)};
        for(int r=0;r<4;r++){
            const auto& actor=a.actor[r];
            if(!actor.visible)continue;
            auto skull=actor.skull(Role(r));
            Head head(Role(r),actor.e,actor.convergence);
            head.tissue=actor.tissue;
            // The optical centre follows the rendered red edge of the lip.
            // Measure the aperture in the model's units before projection.
            auto edge=[&](bool upper){
                float angle=Head::lipAngle(Head::commissureSpans/2);
                return head.fitted(head.skin(angle,head.mouthY,false,upper).p.xyz);
            };
            const V lips=skull.at(.5f*(edge(false)+edge(true)));
            const V eyes=a.eyes(Role(r));
            const auto m=head.lips(head.mouthCenter());
            printf("%d,%d,%.3f,%.3f,%.4f",i,r,a.shot.start,len(skull.x),m.top-m.low);
            for(const auto& view:views){
                printf(",%.4f",dot(unit(view.basis.o-eyes),unit(skull.z)));
                view.print(lips);
                view.print(eyes);
                for(int side=0;side<2;side++){
                    const auto& hand=actor.finger[side];
                    V palm{};
                    for(int j=0;j<4;j++)palm+=hand[j][0].xyz*.25f;
                    view.print(palm);
                    view.print(.5f*(hand[4][3].xyz+hand[0][3].xyz));
                }
            }
            puts("");
        }
        i++;
    }
}
}

int main(int argc,char** argv){
    try{
        if(argc!=2)throw std::runtime_error("project ID");
        printf("i,role,shot,face_size,gap");
        for(const char* view:{"w","p"}){
            printf(",%sfront",view);
            for(const char* name:{"talk","eye","handL","padL","handR","padR"})
                for(char c:{'x','y','z'})printf(",%s%s%c",view,name,c);
        }
        puts("");
        record(argv[1]);
    }catch(const std::exception& e){
        fprintf(stderr,"project: %s\n",e.what());
        return 1;
    }
}
