// clang++ -std=c++20 -O3 -Wno-unused show/figure/furniture.cpp -o out/figure/furniture
// Plays June and Felix films without drawing them and lists where an arm, a leg or the body goes into the kitchen's furniture.
//   furniture FILM ...    one line for each stretch of frames: who, what, how deep, when
#include "../june-felix/sequence.hpp"
#include "touching.hpp"
#include <cstdio>
using namespace jf;using namespace jf::figure;
int main(int argc,char** argv){
    setenv("FIGURE","1",1);
    for(int a=1;a<argc;a++){
        string id=argv[a];Take take(id);Book::prepare(take);
        for(int j=0;j<4;j++){
            struct Run {int from=-1,last=-9,at=0;float deep=0;string into;};std::map<string,Run> runs;
            auto close=[&](const string& part,Run& r){if(r.from>=0)printf("%-20s %-6s %-9s %5.0f mm into the %-8s %6.2f-%6.2fs (worst %.2fs)\n",id.c_str(),people[j],part.c_str(),r.deep,r.into.c_str(),r.from/30.,r.last/30.,r.at/30.);r=Run{};};
            for(int i=0;i<int(take.frames.size());i++){
                if(!take.at(i).actor[j].visible)continue;
                Pose p=Look::everyday(Role(j)).body.fit(take.at(i).actor[j]);
                touching(p,j,[&](const char* part,V at,float round){
                    for(auto& s:solids()){float d=s.depth(at)+round;if(d<(round<12?14:10))continue;
                        auto& r=runs[part];if(i-r.last>6)close(part,r);if(r.from<0)r.from=i;r.last=i;if(d>r.deep){r.deep=d;r.at=i;r.into=s.name;}}
                });
            }
            for(auto& [part,r]:runs)close(part,r);
        }
        fflush(stdout);
    }
}
