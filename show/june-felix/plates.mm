// Clean backgrounds in registration with the film, through the same
// aperture, shutter and motion path. The occupied stage is still needed
// for camera marks, eye lines, focus pulls and cuts inside a script cue.
#include "render.hpp"
#include "sequence.hpp"
#include <iostream>
#include <iomanip>
#include <memory>
#ifdef JF_CURTAIN
#include "curtain/call.hpp"
#endif

namespace {
using namespace jf;
#ifdef JF_CURTAIN
using Show=curtain::Call;
#else
using Show=Book;
#endif

struct Empty : Show {
    struct Camera {
        const Take& plate;
        Take actors;
        Show::Camera track;
        Camera(Take& work,float aspect):plate(work),actors(work),track(actors,aspect){
            Show::prepare(actors);
            work.frames=actors.frames;
        }
        const Action& onSet(const Action& a)const{
            return actors.frames.at(&a-plate.frames.data());
        }
        Shot shot(const Action& a)const{return track.shot(onSet(a));}
        Lens cover(const Action& a)const{return track.cover(onSet(a));}
        Light lights(const Action& a,Lens lens)const{
            auto light=track.lights(onSet(a),lens);
            // Preserve the gaffer's cue even for a tight product shot.
            // Clear the cast, table contacts, liquid, steam and display
            // emitters. Keep doors, casements, clock and chair animation.
            for(auto& p:light.floor.hip)p={};
            for(auto& p:light.floor.shoe)p={};
            for(auto& p:light.floor.object)p={};
            light.cup=light.liquid=light.screen=light.spout={};
            light.jet=light.drift=light.phone=light.normal={};
            return light;
        }
    };
    static void prepare(Take& work){
        for(auto& a:work.frames){
            for(auto& actor:a.actor)actor.visible=false;
            for(auto& prop:a.prop)prop.visible=false;
            a.pouring=-1;
        }
    }
};

void expose(int width,int height,int samples,bool metadata){
    std::unique_ptr<Renderer> film;
    if(!metadata){
        film=std::make_unique<Renderer>(width,height,2048);
        Mesh room;
        Apartment home(room);
        home.fixed();
#ifdef JF_CURTAIN
        film->prepare(room,curtain::buildStreet,[&](Mesh& m){curtain::fitInterior(m,home.mount);});
#else
        film->prepare(room);
#endif
    }
    std::unique_ptr<Playback<Empty>> unit;
    string name;
    int i;
    std::cout<<std::setprecision(9);
    while(std::cin>>name){
        if(!(std::cin>>i))throw std::runtime_error("Expected a frame number");
#ifdef JF_CURTAIN
        if(name!="20")throw std::runtime_error("Use the apartment stage");
#else
        if(name=="20")throw std::runtime_error("Use the exterior stage");
#endif
        if(!unit||name!=unit->take.id)
            unit=std::make_unique<Playback<Empty>>(name,float(width)/height,samples);
        if(i<0||i>=int(unit->take.frames.size()))throw std::runtime_error("Frame out of bounds");
        const auto& a=unit->take.at(i);
        if(metadata){
            auto l=unit->cam.cover(a);
            auto e=unit->cam.lights(a,l);
            std::cout<<name<<' '<<i<<' '<<l.eye.x<<' '<<l.eye.y<<' '<<l.eye.z<<' '
                     <<l.target.x<<' '<<l.target.y<<' '<<l.target.z<<' '<<l.width<<' '
                     <<l.focus<<' '<<l.aperture<<' '<<l.roll<<' '<<a.clock<<' '<<e.exposure<<'\n';
            continue;
        }
        auto& frame=unit->prepare(i);
        for(size_t j=0;j+1<frame.lengths.size();j++)
            if(frame.lengths[j])throw std::runtime_error("Unexpected foreground geometry");
        if(film->pending)film->queueFrame(stdout);
        film->render(frame.mesh,frame.lens,frame.light,samples,a.time,&unit->exposure);
    }
    if(!std::cin.eof())throw std::runtime_error("Expected shot and frame pairs");
    if(film&&film->pending)film->write(stdout);
}
} // namespace

int main(int argc,const char** argv){
    @autoreleasepool{
        try{
            if(argc!=5)throw std::runtime_error("plates WIDTH HEIGHT SAMPLES [track|render]");
            int w=atoi(argv[1]),h=atoi(argv[2]),s=atoi(argv[3]);
            std::string mode=argv[4];
            if(w<16||w>8192||h<16||h>8192||s<1||s>64||(mode!="track"&&mode!="render"))
                throw std::runtime_error("Invalid dimensions, samples or mode");
            expose(w,h,s,mode=="track");
        }catch(const std::exception& e){
            fprintf(stderr,"plates: %s\n",e.what());
            return 1;
        }
    }
    return 0;
}
