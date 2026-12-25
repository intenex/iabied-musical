// The songs' stage. Raw RGBA frames on stdout:
//   out/numbers/stage SHOW WIDTH HEIGHT SAMPLES START_FRAME COUNT [STEP]
//   out/numbers/stage SHOW WIDTH HEIGHT SAMPLES FRAME,FRAME,...     these frames, in this order
//   out/numbers/stage SHOW shots                                    when each shot starts, in seconds
#include <functional>
#include "../june-felix/render.hpp"
#include "../june-felix/wardrobe.hpp"
#include "checks.hpp"
#include "shows.hpp"
#include "lettering.hpp"
#include <fstream>
#include <iostream>
#include <set>
#include <signal.h>
#include <sstream>

using namespace jf;
int main(int argc,const char** argv){@autoreleasepool{
    const string places=argc>5?argv[5]:"";
    const bool list=places.find(',')!=string::npos;
    if(argc>=3&&string(argv[2])=="widths"){ // stage SHOW widths [tall]: each shot's start, its end and how many millimetres it holds: which are the close-ups
        try{
            const bool tall=argc>3&&string(argv[3])=="tall";numbers::OPENING=tall?9/16.f:16/9.f;auto show=numbers::open(argv[1]);show->aspect=numbers::OPENING;
            float from=0;int last=show->shot(0);const int n=int(show->duration()*30);
            for(int f=1;f<=n;f++){const int s=f<n?show->shot(f/30.f):-99;if(s!=last){const float mid=(from+f/30.f)/2;printf("%.3f %.3f %.0f\n",from,f/30.f,show->lens(mid).width);from=f/30.f;last=s;}}
            return 0;
        }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
    }
    if(argc==3&&string(argv[2])=="shots"){
        try{auto show=numbers::open(argv[1]);int last=-1;for(int f=0;f<show->duration()*30;f++){int s=show->shot(f/30.f);if(s!=last){printf("%.3f",f/30.f);for(float a:{16/9.f,9/16.f}){show->aspect=a;Lens l=show->lens(f/30.f+.001f);printf("  %s at %.0f,%.0f,%.0f width %.0f",a>1?"16:9":"9:16",l.target.x,l.target.y,l.target.z,l.width);}puts("");}last=s;}return 0;} // the time of each cut, and what the picture holds just after it
        catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
    }
    if(argc>=3&&(string(argv[2])=="lights"||string(argv[2])=="pops"||string(argv[2])=="faces"||string(argv[2])=="cropped"||string(argv[2])=="signs"||string(argv[2])=="edges")){ // checks.hpp: stage SHOW lights | stage SHOW pops|faces|cropped [tall] [START COUNT]
        try{
            const bool tall=argc>3&&string(argv[3])=="tall";numbers::OPENING=tall?9/16.f:16/9.f;auto show=numbers::open(argv[1]);
            if(string(argv[2])=="lights")numbers::lightSteps(*show);else if(string(argv[2])=="edges"){figure::Dresser::stiff=true;numbers::edges(*show);}
            else{int i=tall?4:3;const int from=argc>i?atoi(argv[i]):0,count=argc>i+1?atoi(argv[i+1]):1<<30;if(string(argv[2])=="faces"){figure::Dresser::stiff=true;numbers::faces(*show,from,count);}else if(string(argv[2])=="cropped"){figure::Dresser::stiff=true;numbers::cropped(*show,from,count);}else if(string(argv[2])=="signs"){figure::Dresser::stiff=true;numbers::signs(*show,from,count);}else numbers::pops(*show,from,count);}
            return 0;
        }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
    }
    if(argc<7&&!list){std::cerr<<"stage SHOW WIDTH HEIGHT SAMPLES START COUNT [STEP]\n";return 2;}
    try{
        int w=atoi(argv[2]),h=atoi(argv[3]),samples=atoi(argv[4]),start=atoi(argv[5]),count=list?0:atoi(argv[6]),step=argc>7?atoi(argv[7]):1;
        vector<int> frames;
        if(list){std::stringstream in(places);string one;while(std::getline(in,one,','))if(!one.empty())frames.push_back(atoi(one.c_str()));count=int(frames.size());}
        numbers::OPENING=float(w)/h;auto show=numbers::open(argv[1]);
        if(getenv("JF_DRAFT"))figure::Dresser::draft(); // scattered stills four times as fast, with rough folds: framing and words only (tools/dev/lyzone.sh)
        int shadow=getenv("JF_SHADOW")?atoi(getenv("JF_SHADOW")):samples>=16?4096:2048;
        Renderer film(w,h,shadow);
        numbers::Reel reel(*show,samples);
        // JF_SLOW=0.6: slow motion, as from a camera that runs faster. Frame i is then i/30*0.6 seconds into the song.
        if(const char* q=getenv("JF_SLOW")){const float k=float(atof(q));if(k<.05f||k>1)throw std::runtime_error("JF_SLOW: 0.05 to 1");reel.fps=30/k;numbers::slowly=k<1;}
        bool map=getenv("JF_TIME");
        // JF_LETTERED=file: note for every frame whether words are in the picture ("123 1"), for the films in other languages
        FILE* notes=getenv("JF_LETTERED")?fopen(getenv("JF_LETTERED"),"a"):nullptr;
        // JF_NEAR=file: how far from the lens the nearest bit of anybody is, in metres of the film ("123 4.561"): where a cutout hangs
        FILE* near=getenv("JF_NEAR")?fopen(getenv("JF_NEAR"),"a"):nullptr;
        std::unique_ptr<numbers::Lettering> words;if(notes)words=std::make_unique<numbers::Lettering>();
        // JF_ONLY=file: play the whole run, so clothes move as they should, but draw only the frames in this list
        std::set<int> only;if(getenv("JF_ONLY")){std::ifstream in(getenv("JF_ONLY"));for(int f;in>>f;)only.insert(f);}
        for(int i=0;i<count;i++)@autoreleasepool{
            int f=list?frames[i]:start+i*step;
            auto a=std::chrono::steady_clock::now();
            auto& pic=reel.prepare(f);
            if(!only.empty()&&!only.count(f))continue;
            auto b=std::chrono::steady_clock::now();
            film.render(pic.mesh,pic.lens,pic.light,samples,f/reel.fps,&reel.exposure);
            film.write(stdout);
            if(near){const V back=pic.lens.frame().z;float d=1e9f;for(auto& v:pic.mesh.v)d=std::min(d,-dot(V(v.p.xyz)-pic.lens.eye,back));fprintf(near,"%d %.3f\n",f,d/show->metre());fflush(near);}
            if(notes){fprintf(notes,"%d %d\n",f,int(words->seen(pic.mesh,pic.lens,show->aspect)));fflush(notes);}
            auto c=std::chrono::steady_clock::now();
            if(map)fprintf(stderr,"%d build %.3f render %.3f  %.2fM triangles\n",f,std::chrono::duration<float>(b-a).count(),std::chrono::duration<float>(c-b).count(),pic.mesh.tri.size()/3e6f);
        }
        fflush(stdout);
    }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
}return 0;}
