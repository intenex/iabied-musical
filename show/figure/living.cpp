// clang++ -std=c++20 -O3 -Wno-unused show/figure/living.cpp -o out/figure/living
// Plays a June and Felix film without drawing it and writes how heads, chests and faces move, for tools/capture/compare.py.
//   living FILM OUT.bin     per frame and lead: visible, head axes (9), head place (3), chest axes (9), shoulders' middle (3), wrists (6), 28 face controls
#include "../june-felix/sequence.hpp"
#include <cstdio>
using namespace jf;
int main(int argc,char** argv){
    if(argc<3)return 1;
    Take take(argv[1]);Book::prepare(take);
    FILE* f=fopen(argv[2],"wb");
    auto put=[&](float v){fwrite(&v,4,1,f);};
    auto v3=[&](V v){put(v.x);put(v.y);put(v.z);};
    for(auto& a:take.frames)for(int j=0;j<2;j++){
        auto& p=a.actor[j];
        put(p.visible);
        const Frame h=p.bone[HEAD],c=p.bone[CHEST];
        v3(h.x);v3(h.y);v3(h.z);v3(p.visible?p.skull(Role(j)).o:V{});
        v3(c.x);v3(c.y);v3(c.z);v3(.5f*(p.bone[UPPER_L].o+p.bone[UPPER_R].o));
        v3(p.bone[WRIST_L].o);v3(p.bone[WRIST_R].o);
        const float* e=reinterpret_cast<const float*>(&p.e);
        for(int k=0;k<28;k++)put(e[k]);
    }
    fclose(f);
}
