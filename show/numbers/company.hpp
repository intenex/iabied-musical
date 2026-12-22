#pragma once
// The company of players and what each of them wears.
#include "puppet.hpp"
#include "costumes.hpp"

namespace jf::numbers {
const Outfit EVERYDAY{};
const Outfit DEBUNKER{.cut=Outfit::GOWN,.cloth=rgb(0x0f4a4e),.second=rgb(0x1d6f70),.trim=rgb(0xd9a441)};
const Outfit HOPEFUL[4]={
    {.cut=Outfit::MORNING,.cloth=rgb(0x34323c),.second=rgb(0xd39a2c),.trim=rgb(0x9b2f3a),.whisker=Whisker::HANDLEBAR},
    {.cut=Outfit::MORNING,.cloth=rgb(0x4a3a34),.second=rgb(0x5d7f58),.trim=rgb(0xd0a13c),.hair={2.3f,1.15f,.62f},.whisker=Whisker::WALRUS},
    {.cut=Outfit::MORNING,.cloth=rgb(0x2d3a4e),.second=rgb(0xa8505e),.trim=rgb(0xe0c48a),.hair={.55f,.6f,.72f},.whisker=Whisker::PENCIL},
    {.cut=Outfit::MORNING,.cloth=rgb(0x43424a),.second=rgb(0x6b5a94),.trim=rgb(0xc9782f),.hair={2.6f,2.4f,2.2f},.whisker=Whisker::IMPERIAL}};

// Studio Nine, 1962.
const Outfit HOSTESS{.cut=Outfit::COCKTAIL,.cloth=rgb(0xe8622c),.second=rgb(0xf4c64a),.trim=rgb(0xd9a441),.hair={.62f,.54f,.50f}};
const Outfit SKEPTIC{.cut=Outfit::SUIT,.cloth=rgb(0x6f6a5c),.second=rgb(0x8f2f2a),.trim=rgb(0x2f6f73),.trousers=rgb(0x45413a),.hair={1.12f,1.08f,1.05f},.specs=Specs::BROWLINE};
const Outfit ANNOUNCER{.cut=Outfit::SUIT,.cloth=rgb(0xf2e9d6),.second=rgb(0x17151b),.trim=rgb(0xb8242b),.trousers=rgb(0x1d1b22),.tuxedo=true};
const Outfit STAGEHAND{.cut=Outfit::CREW,.cloth=rgb(0x2f6f73),.trim=rgb(0xe8622c)};

struct Nothing {void operator()(Mesh&,const Pose&)const{}};
// carry(g,pose): whatever this performer holds or wears on top.
template<class F=Nothing> void dressed(Mesh& g,const Part& part,const Outfit& outfit,float t,Moment m={},F carry={}){
    Pose p=part.pose(t);
    // A skirt and coat tails arrive after the hips do.
    V late{};float sum=0;
    for(int i=1;i<=4;i++){float w=5-i;late+=part.within(part.era(t),t-i*.07f).at*w;sum+=w;}
    m.sway=(late/sum-part.mark(t).at)*.62f;
    float l=len(m.sway);if(l>150)m.sway*=150/l;
    float b=part.score->beat(t);
    m.sway+=Frame{}.turn(Y,part.mark(t).yaw).x*(-26*part.feel(t)*sinf(pi*(b-.38f)));
    p.lagX=12*part.feel(t)*sinf(pi*(b-.3f));p.lagY=9*part.feel(t)*sinf(tau*(b-.2f));
    Wear(g,part.role,p,outfit,m).dress();
    carry(g,p);
}
// Where a flat prop with a handle stands in a fist, its face to `face`. down: how far the handle runs below the hand.
inline Frame held(const Pose& p,int hand,V face=Z,float down=60,float tilt=0){
    const Frame& w=p.bone[hand?WRIST_R:WRIST_L];float s=hand?1:-1;
    Frame f;f.y=unit(w.x*s);f.x=unit(cross(f.y,face));f.z=cross(f.x,f.y);
    f.o=w.at({0,-31,82});f=f.turn(Z,tilt);f.o-=f.y*down;return f;
}
} // namespace jf::numbers
