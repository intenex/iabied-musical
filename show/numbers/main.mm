// The songs' stage. Raw RGBA frames on stdout:
//   out/numbers/stage SHOW WIDTH HEIGHT SAMPLES START_FRAME COUNT [STEP]
#include <functional>
#include "../june-felix/render.hpp"
#include "../june-felix/wardrobe.hpp"
#include "shows.hpp"
#include <iostream>
#include <signal.h>

using namespace jf;
int main(int argc,const char** argv){@autoreleasepool{
    if(argc<7){std::cerr<<"stage SHOW WIDTH HEIGHT SAMPLES START COUNT [STEP]\n";return 2;}
    try{
        int w=atoi(argv[2]),h=atoi(argv[3]),samples=atoi(argv[4]),start=atoi(argv[5]),count=atoi(argv[6]),step=argc>7?atoi(argv[7]):1;
        auto show=numbers::open(argv[1]);
        show->aspect=float(w)/h;
        int shadow=getenv("JF_SHADOW")?atoi(getenv("JF_SHADOW")):samples>=16?4096:2048;
        Renderer film(w,h,shadow);
        numbers::Reel reel(*show,samples);
        bool map=getenv("JF_TIME");
        for(int i=0;i<count;i++)@autoreleasepool{
            int f=start+i*step;
            auto a=std::chrono::steady_clock::now();
            auto& pic=reel.prepare(f);
            auto b=std::chrono::steady_clock::now();
            film.render(pic.mesh,pic.lens,pic.light,samples,f/30.f,&reel.exposure);
            film.write(stdout);
            auto c=std::chrono::steady_clock::now();
            if(map)fprintf(stderr,"%d build %.3f render %.3f  %.2fM triangles\n",f,std::chrono::duration<float>(b-a).count(),std::chrono::duration<float>(c-b).count(),pic.mesh.tri.size()/3e6f);
        }
        fflush(stdout);
    }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
}return 0;}
