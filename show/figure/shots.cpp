// clang++ -std=c++20 -O3 -Wno-unused show/figure/shots.cpp -o out/figure/shots
// The cuts of a June and Felix film, for show/figure/sheet.sh:   shots FILM [tall] [EVERY]
//   one line per moment worth looking at: seconds, shot start, shot end, kind. Two or more per shot, EVERY seconds apart at most.
#include "../june-felix/sequence.hpp"
#include "../june-felix/coverage.hpp"
#include <cstdio>
using namespace jf;
int main(int argc,char** argv){
    if(argc<2)return 1;
    const bool tall=argc>2&&string(argv[2])=="tall";
    const float every=argc>3?atof(argv[3]):2.2f;
    Take take(argv[1]);Book::prepare(take);
    Coverage camera(take,tall?9.f/16:16.f/9);
    const int n=int(take.frames.size());
    for(int i=0;i<n;){
        const Shot s=camera.shot(take.at(i));
        int k=i;while(k<n&&fabsf(camera.shot(take.at(k)).start-s.start)<.001f)k++;
        const float a=i/30.f,b=(k-1)/30.f,d=b-a;
        const int m=d<.9f?1:std::max(2,int(ceilf(d/every)));
        for(int q=0;q<m;q++)printf("%.3f %.3f %.3f %d\n",m==1?a+d/2:a+.12f+(d-.24f)*q/(m-1),a,b,int(s.kind));
        i=k;
    }
}
