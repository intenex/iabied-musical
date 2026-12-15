// Seven hours in the rooms around the table. A clean, silent second unit.
// Coordinates follow the book, in millimetres, Y up. The eight camera
// tracks are separate takes, with independent framing for each camera.
#include "render.hpp"
#include "sequence.hpp"
#include <iostream>
#include <iomanip>
#include <chrono>

using namespace jf;
namespace {
constexpr int fps=30, last=1200;
constexpr int gates[]={0,135,279,396,552,693,839,1011,last+1};
struct Traveller : Coverage {
    using Coverage::Coverage;
    static int cut(int i){
        return int(std::upper_bound(std::begin(gates),std::end(gates),i)-std::begin(gates))-1;
    }
    Light lights(const Action& a,Lens lens)const{
        Light l=Coverage::lights(a,lens);
        // Meter on the paper in the frame, the shaded kettle and the
        // polished wood. Keep the adjustment steady through the switch.
        int i=std::lround(a.time*fps);
        constexpr float compensation[]={1.08f,1.95f,1.054f,1.19f,2.09f,1.18f,1.021f,1.078f};
        l.exposure*=compensation[cut(i)];
        return l;
    }
    Lens cover(const Action& a)const{
        int i=std::lround(a.time*fps),part=cut(i);
        float t=float(i-gates[part])/(gates[part+1]-1-gates[part]);
        float s=part==1 ? .185f*t+.815f*ss(-.03f,.737f,t) : .46f*t+.54f*ss(0,1,t);
        // Move the camera physically, keeping the focal length fixed.
        // The focus mark can travel independently of the optical axis.
        auto travel=[&](V eye,V slide,V target,V follow,float glass,float iris,
                         V focus,V finish,float rack=0.f,float stop=1.f,float crop=.652f){
            V p=eye+s*slide,q=target+s*follow;
            V deep=mix(focus,finish,ss(rack,stop,t));
            float d=len(q-p),f=dot(deep-p,unit(q-p));
            float width=(tall?crop:1.f)*36.f*d/glass;
            return Lens{p,q,width,f,iris};
        };
        switch(part){
        case 0: // The little bag beside the front door.
            return travel(V{-637,1303,-1277},V{122,19,353},V{2198,1476,172},V{-5,-16,225},
                          36,6.32,V{2195,1476,172},V{2160,1392,363},.13f,.84f,.55f);
        case 1: // Bring the family through the glass, past the needle.
            return travel(V{38,979,3674},V{302,-53,19},V{-483,824,4326},V{460,16,0},
                          48.1,8.84,V{-439,809,4291},V{-38,833,4337},.237f,.703f,.613f);
        case 2: // The string lights along Ada's hall.
            return travel(V{-1252,1345,-944},V{-424,-92,77},V{-4037,1219,-717},V{4,11,-3},
                          44,5.1,V{-4037,1219,-731},V{-4037,1219,-731},.21f,.72f,.585f);
        case 3: // Let the lamps go out on camera.
            return travel(V{-1819,1112,3097},V{174,93,-226},V{566,963,3934},V{-103,9,40},
                          35,5.52,V{1302,1311,3784},V{259,797,4017},.28f,.79f,.685f);
        case 4: // Over the stove.
            return travel(V{443,1352,-959},V{329,-59,32},V{1340,1205,-1865},V{-86,-113,-2},
                          43.4,9.04,V{1630,1414,-2102},V{1243,1133,-1798},.176f,.802f,.575f);
        case 5: // Street lights through the plants.
            return travel(V{265,1228,-512},V{367,104,0},V{-716,1282,-2173},V{-245,144,5},
                          54,7.5,V{-621,1110,-2123},V{-512,1292,-6012},.23f,.94f);
        case 6: // The first movement outside.
            return travel(V{-307,1243,-615},V{-42,111,-112},V{-756,1721,-2263},V{125,-121,-5},
                          36,3.75,V{-723,1720,-7134},V{-739,1297,-2300},.687f,.973f,.786f);
        default: // Return to the two chairs as the sun reaches the table.
            return travel(V{-1018,1313,3308},V{474,-158,-538},V{-105,tall?962.f:571.f,-498},V{102,tall?-41.f:158.f,207},
                          31.8,6.54,V{-389,1161,-2089},V{-67,647,-74},.31f,.86f,.698f);
        }
    }
};

struct Home {
    using Camera=Traveller;
    static void prepare(Take& take){
        // The chair marks and kettle at the same instant as Rooms.blend.
        if(take.fps!=fps||take.frames.size()<=412)throw std::runtime_error("Check the source pose recording");
        Action empty=take.at(412);
        for(auto& actor:empty.actor)actor.visible=false;
        for(int k=0;k<COUNT;k++)if(k!=KETTLE)empty.prop[k].visible=false;
        empty.window=empty.freezer=empty.door=empty.blackout=empty.kettle=0;
        empty.pouring=-1;
        take.frames.assign(last+1,empty);
        take.duration=(last+1)/float(fps);
        for(int i=0;i<=last;i++){
            int j=Camera::cut(i);
            Action& a=take.frames[i];
            a.shot={ESTABLISH,gates[j]/float(fps),gates[j+1]/float(fps),-1,-1,-1,0};
            a.time=i/float(fps);
            a.clock=(-1080+624*a.time)/3600.f;
            a.lamp=i<445;
        }
    }
    static void dress(Mesh& m,const Action& a){
        Apartment room(m);
        room.action(a);
        int frame=std::lround(a.time*fps);
        if(Camera::cut(frame)==6){
            // Return to real time for the flight from The Plan.
            Action beat{};
            beat.time=(frame-848)/float(fps);
            beat.clock=6.15f+beat.time/3600.f;
            auto start=m.v.size();
            Swift{m}.flock(beat);
            room.scenery(start);
        }
    }
};

void shoot(int argc,const char** argv){
    if(argc!=5)throw std::runtime_error("home WIDTH HEIGHT SAMPLES [track|movie|scout]");
    int w=atoi(argv[1]),h=atoi(argv[2]),n=atoi(argv[3]);
    std::string mode=argv[4];
    if(w<16||w>8192||h<16||h>8192||n<1||n>64)
        throw std::runtime_error("Bad image size or sample count");
    Playback<Home> unit("03",float(w)/h,n);
    if(mode=="track"){
        std::cout<<"frame,shot,hour,lamp,x,y,z,tx,ty,tz,width,focus,radius\n"<<std::setprecision(9);
        for(int i=0;i<=last;i++){
            auto& a=unit.take.at(i);
            auto c=unit.cam.cover(a);
            std::cout<<i<<','<<Traveller::cut(i)<<','<<a.clock<<','<<a.lamp<<','
                <<c.eye.x<<','<<c.eye.y<<','<<c.eye.z<<','<<c.target.x<<','<<c.target.y<<','<<c.target.z
                <<','<<c.width<<','<<c.focus<<','<<c.aperture<<'\n';
        }
        return;
    }
    Renderer film(w,h,2048);
    Mesh room;
    Apartment(room).fixed();
    film.prepare(room);
    auto expose=[&](int i){
        auto& b=unit.prepare(i);
        if(film.pending)film.queueFrame(stdout);
        film.render(b.mesh,b.lens,b.light,n,unit.take.at(i).time,&unit.exposure);
    };
    if(mode=="scout"){
        int i;
        while(std::cin>>i)expose(i);
        if(!std::cin.eof())throw std::runtime_error("Expected a frame number");
    }else if(mode=="movie"){
        auto start=std::chrono::steady_clock::now();
        for(int i=0;i<=last;i++){
            expose(i);
            if(i%60==0){
                auto duration=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();
                fprintf(stderr,"Home %d / %d  %.1f s\n",i+1,last+1,duration);
            }
        }
    }else throw std::runtime_error("Expected a movie, camera track or list of frames to scout");
    if(film.pending)film.write(stdout);
}
} // namespace

int main(int argc,const char** argv){
    @autoreleasepool{
        try{shoot(argc,argv);}
        catch(const std::exception& e){
            fprintf(stderr,"home: %s\n",e.what());
            return 1;
        }
    }
    return 0;
}
