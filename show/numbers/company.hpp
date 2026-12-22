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
