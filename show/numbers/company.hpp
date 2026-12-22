#pragma once
// The company of players and what each of them wears.
#include "puppet.hpp"
#include "costumes.hpp"

namespace jf::numbers {
const Outfit EVERYDAY{};
const Outfit DEBUNKER{.cut=Outfit::GOWN,.cloth=rgb(0x0f4a4e),.second=rgb(0x2d8a86),.trim=rgb(0xd9a441)};
const Outfit HOPEFUL[4]={
    {.cut=Outfit::MORNING,.cloth=rgb(0x34323c),.second=rgb(0xd39a2c),.trim=rgb(0x9b2f3a),.whisker=Whisker::HANDLEBAR},
    {.cut=Outfit::MORNING,.cloth=rgb(0x4a3a34),.second=rgb(0x5d7f58),.trim=rgb(0xd0a13c),.hair={2.3f,1.15f,.62f},.whisker=Whisker::WALRUS},
    {.cut=Outfit::MORNING,.cloth=rgb(0x2d3a4e),.second=rgb(0xa8505e),.trim=rgb(0xe0c48a),.hair={.55f,.6f,.72f},.whisker=Whisker::PENCIL},
    {.cut=Outfit::MORNING,.cloth=rgb(0x43424a),.second=rgb(0x6b5a94),.trim=rgb(0xc9782f),.hair={2.6f,2.4f,2.2f},.whisker=Whisker::IMPERIAL}};

inline void dressed(Mesh& g,const Part& part,const Outfit& outfit,float t,Moment m={}){
    Pose p=part.pose(t);
    // A skirt and coat tails arrive after the hips do.
    V late{};float sum=0;
    for(int i=1;i<=4;i++){float w=5-i;late+=part.mark(t-i*.07f).at*w;sum+=w;}
    m.sway=(late/sum-part.mark(t).at)*.62f;
    float l=len(m.sway);if(l>150)m.sway*=150/l;
    float b=part.score->beat(t);
    m.sway+=Frame{}.turn(Y,part.mark(t).yaw).x*(-26*part.feel(t)*sinf(pi*(b-.38f)));
    p.lagX=12*part.feel(t)*sinf(pi*(b-.3f));p.lagY=9*part.feel(t)*sinf(tau*(b-.2f));
    Wear(g,part.role,p,outfit,m).dress();
}
} // namespace jf::numbers
