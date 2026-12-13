#include "wardrobe.hpp"
#include "groom.hpp"
#include "render.hpp"
#include "apartment.hpp"
#include "coverage.hpp"
#include "direction.hpp"
#include <chrono>
#include <iostream>
#include <memory>
using namespace jf;
using Clock=std::chrono::steady_clock;

void shoot(int argc,const char** argv){
    int w=argc>1?atoi(argv[1]):960, h=argc>2?atoi(argv[2]):540,samples=argc>3?atoi(argv[3]):1;
    if(w<16||w>8192||h<16||h>8192||samples<1||samples>32)throw std::runtime_error("Bad raster size or sample count");
    Renderer film(w,h,2048);
    Lens lens;
    Light light;
    Mesh g;
    string mode=argc>4?argv[4]:"";
    if(mode=="scene"||mode=="scan"){
        Mesh room;Apartment(room).fixed();film.prepare(room);
        std::unique_ptr<Take> current;
        auto paint=[&](const string& id,int i){
            if(id.empty()||id.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789~-")!=string::npos)
                throw std::runtime_error("Invalid take name");
            if(!current||id!=current->id){
                current=std::make_unique<Take>(id);
                rehearse(*current);
            }
            if(i<0||i>=int(current->frames.size()))throw std::runtime_error("Frame out of bounds");
            Coverage camera(*current,float(w)/h);
            auto& a=current->at(i);
            g.reset();
            lens=camera.cover(a);light=camera.lights(a,lens);
            for(int j=0;j<4;j++)if(a.actor[j].visible)Costume(g,Role(j),a.actor[j]).build();
            Props(g).build(a,id=="00");
            Apartment(g).action(a);
            film.render(g,lens,light,samples,a.time);
            film.write(stdout);
        };
        if(mode=="scan"){
            string id;int i;
            while(std::cin>>id>>i)paint(id,i);
            if(!std::cin.eof())throw std::runtime_error("Expected ID FRAME pairs");
            return;
        }
        if(argc<8)throw std::runtime_error("scene ID START COUNT [STEP]");
        int start=atoi(argv[6]),count=atoi(argv[7]),step=argc>8?atoi(argv[8]):1;
        if(start<0||step<1||count<1||start+int64_t(count-1)*step>=50000)throw std::runtime_error("Frames out of bounds");
        auto t0=Clock::now();
        for(int k=0;k<count;k++){
            paint(argv[5],start+k*step);
            if(count>=10&&((k+1)%120==0||k+1==count)){
                double ms=std::chrono::duration<double>(Clock::now()-t0).count()*1000/(k+1);
                fprintf(stderr,"%s %d/%d   %.1f ms/frame   %zu vertices\\n",argv[5],k+1,count,ms,g.v.size()+room.v.size());
            }
        }
        return;
    }
    if(mode=="study"||mode=="details"){
        std::unique_ptr<Take> current;
        auto closeup=[&](const string& shot,float t,int actor,float azimuth,float width,float y){
            if(shot.empty()||shot.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789~-")!=string::npos
               ||actor<0||actor>=4||width<=0||!std::isfinite(t))throw std::runtime_error("Invalid study");
            if(!current||shot!=current->id){
                current=std::make_unique<Take>(shot);rehearse(*current);
            }
            Role id=Role(actor);
            const auto& a=current->sec(t);
            auto& p=a.actor[id];
            if(!p.visible)throw std::runtime_error("Not on stage");
            g.reset();
            Costume(g,id,p).build();
            float yaw=azimuth*deg;
            V mark=a.mark(id);
            V d=unit(rot(p.bone[HEAD].z,Y,-yaw)*V{1,0,1});
            lens.target=mark-Y*(width*.116f);
            lens.eye=lens.target+d*(width*1.58f)+Y*54;
            lens.width=width;lens.focus=len(a.eyes(id)-lens.eye);
            lens.aperture=7;
            if(mode=="details"){
                auto head=p.skull(id);
                V target=head.at({0,y,75});
                V dir=unit(head.turn(Y,-yaw).z);
                lens.target=target;lens.eye=target+dir*720;
                lens.focus=720;lens.aperture=.82;
            }
            auto r=lens.frame();
            light.center=mark;
            light.span=std::max(290.f,width*.94f);
            float sign=id==FELIX?-1:1;
            light.key=r.dir(V{sign*.78f,.84f,.95f});
            light.rim=r.dir(V{-sign,.35f,-.57f});
            light.exposure=.67f;
            film.render(g,lens,light,samples);
            film.write(stdout);
        };
        if(mode=="study"){
            if(argc<10)throw std::runtime_error("study ID SECOND ROLE YAW WIDTH");
            closeup(argv[5],atof(argv[6]),atoi(argv[7]),atof(argv[8]),atof(argv[9]),0);
        }else{
            string id;float time,az,width,y;int role;
            while(std::cin>>id>>time>>role>>az>>width>>y)closeup(id,time,role,az,width,y);
            if(!std::cin.eof())throw std::runtime_error("Expected ID SECOND ROLE YAW WIDTH HEIGHT");
        }
        return;
    }
    Role role=Role(argc>4?atoi(argv[4]):0);
    float yaw=(argc>5?atof(argv[5]):16)*deg;
    float pitch=(argc>6?atof(argv[6]):0)*deg;
    Expression e;
    e.jaw=argc>7?atof(argv[7]):.13f;
    e.smile=argc>8?atof(argv[8]):0;
    e.cheek=e.smile*.75f;e.knit=.12f;e.inner=.34f;e.gazeX=-yaw*.10f;
    e.blink=argc>9?atof(argv[9]):0;
    g.f=Frame{}.turn(Y,yaw).turn(X,pitch);
    Head face(role,e);
    face.build(g);
    Groom(face,g).build();
    lens.eye={0,0,890};lens.target={0,10,0};lens.width=argc>10?atof(argv[10]):490;
    lens.focus=819;lens.aperture=1.85f;
    light.exposure=.72;
    auto t=Clock::now();
    for(int i=0;i<5;i++)film.render(g,lens,light,samples);
    fprintf(stderr,"%zu vertices, %.2f ms/frame\n",g.v.size(),std::chrono::duration<double>(Clock::now()-t).count()*200);
    film.write(stdout);
}
int main(int argc,const char** argv){
    @autoreleasepool{
        try{shoot(argc,argv);}catch(const std::exception& e){fprintf(stderr,"stage: %s\n",e.what());return 1;}
    }
    return 0;
}
