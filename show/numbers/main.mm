// The songs' stage. Raw RGBA frames on stdout:
//   out/numbers/stage SHOW WIDTH HEIGHT SAMPLES START_FRAME COUNT [STEP]
//   out/numbers/stage SHOW WIDTH HEIGHT SAMPLES FRAME,FRAME,...     these frames, in this order
//   out/numbers/stage SHOW shots                                    when each shot starts, in seconds
#include <functional>
#include "../june-felix/render.hpp"
#include "../june-felix/wardrobe.hpp"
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
    if(argc==3&&string(argv[2])=="shots"){
        try{auto show=numbers::open(argv[1]);int last=-1;for(int f=0;f<show->duration()*30;f++){int s=show->shot(f/30.f);if(s!=last)printf("%.3f\n",f/30.f);last=s;}return 0;}
        catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
    }
    if(argc==3&&string(argv[2])=="lights"){ // where the light on the stage steps between two frames that aren't a cut (nothing is drawn)
        try{
            auto show=numbers::open(argv[1]);
            for(float aspect:{16/9.f,9/16.f}){
                show->aspect=aspect;
                vector<V> at;for(float x:{-1800.f,-1000.f,-400.f,0.f,400.f,1000.f,1800.f})for(float y:{150.f,900.f,1700.f})for(float z:{-2200.f,-500.f,300.f})at.push_back(V{x,y,z});
                vector<float> was;vector<vector<float>> change;const int n=int(show->duration()*30);
                for(int f=0;f<n;f++){
                    Light l=show->light(f/30.f,show->lens(f/30.f));vector<float> now;
                    for(V p:at){
                        float sum=(l.skyRGB.x+l.skyRGB.y+l.skyRGB.z)*2;
                        for(int k=0;k<9;k++){
                            const Q* q=&l.lamps[4*k];V from{q[0].x,q[0].y,q[0].z},axis{q[1].x,q[1].y,q[1].z},d=p-from;float away=len(d),in=dot(d*(1/std::max(away,1.f)),axis);
                            float cone=q[0].w<=q[1].w?float(in>q[1].w):smooth(sat((in-q[1].w)/(q[0].w-q[1].w)));if(!k)cone=mix(q[3].y,1.f,cone);
                            float reach=k?q[2].w:0;sum+=(q[2].x+q[2].y+q[2].z)*cone*(reach>0?1/(1+away*away/(reach*reach)):1);
                        }
                        now.push_back(sum);
                    }
                    if(f)for(size_t i=0;i<now.size();i++)was[i]=fabsf(now[i]-was[i])/(.6f+std::min(now[i],was[i]));
                    if(f)change.push_back(was);
                    was=now;
                }
                for(int f=2;f+2<int(change.size());f++){
                    if(show->shot((f-1)/30.f)!=show->shot((f+3)/30.f))continue; // change[f]: from frame f to f+1
                    float worst=0;for(size_t i=0;i<at.size();i++){float c=change[f][i],round=std::max({change[f-2][i],change[f-1][i],change[f+1][i],change[f+2][i]});if(c>2.5f*(round+.01f))worst=std::max(worst,c);}
                    if(worst>.06f)printf("%s %5d %8.3f s: the light changes by %.0f%% in one frame\n",aspect>1?"16:9":"9:16",f+1,(f+1)/30.f,worst*100);
                }
            }
            return 0;
        }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
    }
    if(argc<7&&!list){std::cerr<<"stage SHOW WIDTH HEIGHT SAMPLES START COUNT [STEP]\n";return 2;}
    try{
        int w=atoi(argv[2]),h=atoi(argv[3]),samples=atoi(argv[4]),start=atoi(argv[5]),count=list?0:atoi(argv[6]),step=argc>7?atoi(argv[7]):1;
        vector<int> frames;
        if(list){std::stringstream in(places);string one;while(std::getline(in,one,','))if(!one.empty())frames.push_back(atoi(one.c_str()));count=int(frames.size());}
        auto show=numbers::open(argv[1]);
        show->aspect=float(w)/h;
        int shadow=getenv("JF_SHADOW")?atoi(getenv("JF_SHADOW")):samples>=16?4096:2048;
        Renderer film(w,h,shadow);
        numbers::Reel reel(*show,samples);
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
            film.render(pic.mesh,pic.lens,pic.light,samples,f/30.f,&reel.exposure);
            film.write(stdout);
            if(near){const V back=pic.lens.frame().z;float d=1e9f;for(auto& v:pic.mesh.v)d=std::min(d,-dot(V(v.p.xyz)-pic.lens.eye,back));fprintf(near,"%d %.3f\n",f,d/show->metre());fflush(near);}
            if(notes){fprintf(notes,"%d %d\n",f,int(words->seen(pic.mesh,pic.lens,show->aspect)));fflush(notes);}
            auto c=std::chrono::steady_clock::now();
            if(map)fprintf(stderr,"%d build %.3f render %.3f  %.2fM triangles\n",f,std::chrono::duration<float>(b-a).count(),std::chrono::duration<float>(c-b).count(),pic.mesh.tri.size()/3e6f);
        }
        fflush(stdout);
    }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
}return 0;}
