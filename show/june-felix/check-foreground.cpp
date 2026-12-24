// What of the other person passes between the lens and the one the shot is about? An elbow filling a corner or a hand flashing past
// the lens is a blur nobody can read. Lists every stretch of a single or a close-up with any part of the other in front, and in shots
// over a shoulder their arms and hands. The cure is a row in outOfFrame() (farewell.hpp).
//   xcrun -sdk macosx clang++ -std=c++20 -O2 -DJF_STAGE=1 show/june-felix/check-foreground.cpp -o out/june-felix/check-foreground
//   out/june-felix/check-foreground 05 08       (no names: every scene)
#include "sequence.hpp"
#include <filesystem>
using namespace jf;

namespace {
constexpr float WORTH=.006f; // of the picture's area: smaller than this nobody notices
struct Ball {const char* part;V o;float r;bool arm;};
void run(const string& id){
    Take take(id);Book::prepare(take);
    for(int tall:{0,1}){
        const float aspect=tall?9.f/16:16.f/9;
        Coverage camera(take,aspect);
        struct Seen {int from=-1,to=-1;float most=0;string part;float start=0,end=0;int kind=0;Role who=JUNE;} seen;
        auto tell=[&]{
            if(seen.from<0)return;
            printf("%-16s %-4s %-6s in %s %6.2f-%6.2f : %6.2f-%6.2f s, %4.1f%% of the picture, %s\n",id.c_str(),tall?"tall":"wide",seen.who==JUNE?"June":"Felix",
                seen.kind==SINGLE?"single":seen.kind==CLOSE?"close ":"over  ",seen.start,seen.end,seen.from/30.f,seen.to/30.f,100*seen.most,seen.part.c_str());
            seen={};
        };
        for(int i=0;i<int(take.frames.size());i++){
            const auto& a=take.at(i);auto sh=camera.shot(a);auto lens=camera.cover(a);
            if(seen.from>=0&&(sh.start!=seen.start||i-seen.to>3))tell();
            if(sh.kind<SINGLE||sh.kind==INSERT||sh.lead<0||sh.lead>1)continue;
            const Role lead=Role(sh.lead),who=lead==JUNE?FELIX:JUNE;const auto& p=a.actor[who];
            if(!p.visible||!a.actor[lead].visible)continue;
            const Frame view=lens.frame();const float zoom=len(lens.eye-lens.target)/lens.width; // see LipRays in check-sightlines.cpp
            const float far=-view.local(a.actor[lead].bone[HEAD].o).z;
            vector<Ball> balls;const auto& b=p.bone;
            for(int s:{0,1}){
                V u=b[s?UPPER_R:UPPER_L].o,e=b[s?ELBOW_R:ELBOW_L].o,w=b[s?WRIST_R:WRIST_L].o;
                for(float k:{.35f,.7f})balls.push_back({"upper arm",mix(u,e,k),58,true});
                balls.push_back({"elbow",e,55,true});balls.push_back({"forearm",mix(e,w,.5f),46,true});
                balls.push_back({"hand",mix(w,p.finger[s][2][0].xyz,.7f),46,true});balls.push_back({"fingers",p.finger[s][1][2].xyz,16,true});
                balls.push_back({"shoulder",u,75,false});
            }
            balls.push_back({"head",b[HEAD].at({0,20,0}),115,false});balls.push_back({"chest",b[CHEST].o,150,false});
            float cover=0,most=0;string part;
            for(auto& ball:balls){
                if(sh.kind==OVER&&!ball.arm)continue;
                V q=view.local(ball.o);float z=-q.z;
                if(z<60||z>.8f*far)continue;
                float x=q.x*zoom/z,y=q.y*zoom/z*aspect,r=ball.r*zoom/z; // the picture is -.5 to .5 both ways
                float w=std::min(.5f,x+r)-std::max(-.5f,x-r),h=std::min(.5f,y+r*aspect)-std::max(-.5f,y-r*aspect);
                if(w<=0||h<=0)continue;
                float area=w*h*.8f;cover+=area;if(area>most)most=area,part=ball.part;
            }
            if(cover<WORTH)continue;
            if(seen.from<0)seen={i,i,0,part,sh.start,sh.end,int(sh.kind),who};
            seen.to=i;if(cover>seen.most)seen.most=cover,seen.part=part;
        }
        tell();
    }
}
}
int main(int argc,char** argv){
    vector<string> ids(argv+1,argv+argc);
    if(ids.empty()){
        namespace fs=std::filesystem;
        for(auto& e:fs::directory_iterator(fs::path(Take::prefix("")).parent_path())){
            auto s=e.path().stem().string();
            if(e.path().extension()==".pose"&&s.starts_with("book-"))ids.push_back(s.substr(5));
        }
        std::sort(ids.begin(),ids.end());
    }
    for(auto& id:ids)run(id);
}
