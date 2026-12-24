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

// An evening at home, 1926, and the people in the pictures on the wall (No. 16).
const Outfit CROONER{.cut=Outfit::MORNING,.cloth=rgb(0x17161b),.second=rgb(0xf1ebdd),.trim=rgb(0xf3eee2),.trousers=rgb(0x1b1a20),.hair={.62f,.58f,.56f},.whisker=Whisker::PENCIL,.hat=false};
const Outfit LADY{.cut=Outfit::FLAPPER,.cloth=rgb(0xf1e6cf),.second=rgb(0x1f7f70),.trim=rgb(0xd6a648),.hair={.66f,.56f,.52f},.feather=rgb(0x3fae98),.lid=Lid::BANDEAU};
const Outfit BUTLER{.cut=Outfit::SUIT,.cloth=rgb(0x1b1a20),.second=rgb(0x17151b),.trim=rgb(0x17151b),.trousers=rgb(0x34323a),.tuxedo=true};
const Outfit SAILOR{.cut=Outfit::MIDDY,.cloth=rgb(0xf4efe2),.second=rgb(0x1f3357),.trim=rgb(0xd23a2c),.trousers=rgb(0x1f3357),.lid=Lid::SAILOR};
const Outfit CHEMIST{.cut=Outfit::SUIT,.cloth=rgb(0xf0eadb),.second=rgb(0x7a5a34),.trim=rgb(0x2f6f73),.trousers=rgb(0x4a4238),.specs=Specs::HALFMOON,.hem=-.86f};
const Outfit REPORTER{.cut=Outfit::FLAPPER,.cloth=rgb(0x3b5a8c),.second=rgb(0x8c2f3a),.trim=rgb(0xd6a648),.hair={.66f,.56f,.52f},.feather=rgb(0xf1e6cf),.lid=Lid::BANDEAU};
const Outfit MILLIONAIRE{.cut=Outfit::SUIT,.cloth=rgb(0x1b1a20),.second=rgb(0x17151b),.trim=rgb(0xf1ebdd),.trousers=rgb(0x1b1a20),.tuxedo=true,.lid=Lid::TOPPER};
const Outfit PASSENGER{.cut=Outfit::GOWN,.cloth=rgb(0x7a2740),.second=rgb(0xb0506a),.trim=rgb(0xe0b45c)};
const Outfit BRIDE{.cut=Outfit::COCKTAIL,.cloth=rgb(0xf8f2e6),.second=rgb(0xf3e6d2),.trim=rgb(0xf0e6d6),.lid=Lid::VEIL};
const Outfit GROOM{.cut=Outfit::SUIT,.cloth=rgb(0x5a4334),.second=rgb(0xc8a25a),.trim=rgb(0xa8402f),.trousers=rgb(0x4a382d)};
const Outfit OFFICIAL{.cut=Outfit::SUIT,.cloth=rgb(0x5d6068),.second=rgb(0x44464e),.trim=rgb(0x7a2a2a),.trousers=rgb(0x50535b),.specs=Specs::BROWLINE};

// The lecture, 1962 (No. 04).
const Outfit PROFESSOR{.cut=Outfit::TWEED,.cloth=rgb(0xc98a2c),.second=rgb(0xc8322a),.trim=rgb(0xe8dcc0),.trousers=rgb(0x5a3524),.hair={1.5f,1.5f,1.6f},.specs=Specs::HALFMOON};
const Outfit STUDENT{.cut=Outfit::ROLLNECK,.cloth=rgb(0x2b2a33),.second=rgb(0xc9302a),.trim=rgb(0xd9a441),.trousers=rgb(0x26252d),.hair={.62f,.58f,.56f},.specs=Specs::SHADES};

// ---------------------------------------------------------------- No. 18, the crowd: people out of doors today
const Outfit MOM{.cut=Outfit::PARKA,.cloth=rgb(0xa8452f),.second=rgb(0xd9b25a),.trim=rgb(0xc9a24e),.trousers=rgb(0x2c3a52),.feather=rgb(0xefe6d2),.lid=Lid::BOBBLE};
const Outfit DAD{.cut=Outfit::PARKA,.cloth=rgb(0x2f4a3c),.second=rgb(0xc98a3a),.trim=rgb(0xc9a24e),.trousers=rgb(0x35322f),.feather=rgb(0x3b4148),.lid=Lid::BEANIE};
const Outfit KID{.cut=Outfit::PARKA,.cloth=rgb(0xe0a52a),.second=rgb(0xf0e8d6),.trim=rgb(0xc9a24e),.trousers=rgb(0x2b3a5c),.feather=rgb(0x2f7f83),.lid=Lid::BOBBLE};
const Outfit OFFICER{.cut=Outfit::UNIFORM,.cloth=rgb(0x1c2740),.second=rgb(0x10182b),.trim=rgb(0xc8ccd2),.trousers=rgb(0x141b2c),.feather=rgb(0x1a2540),.lid=Lid::PEAKED};
const Outfit SOLDIER{.cut=Outfit::UNIFORM,.cloth=rgb(0x5a5f3c),.second=rgb(0x3c4228),.trim=rgb(0xb99a4e),.trousers=rgb(0x4c5133),.hair={.42f,.30f,.26f},.feather=rgb(0x7a1f2b),.lid=Lid::BERET,.skin={.56f,.42f,.36f},.cast={1.045f,1.03f,1.09f}};
const Outfit PARAMEDIC{.cut=Outfit::UNIFORM,.cloth=rgb(0x1f6f6c),.second=rgb(0x174f50),.trim=rgb(0xdfe4e2),.trousers=rgb(0x1a4a4c),.hair={3.4f,1.9f,1.05f},.skin={1.02f,.97f,.94f},.cast={.97f,1.05f,.94f}};
const Outfit NEIGHBOUR{.cut=Outfit::PARKA,.cloth=rgb(0x3a4f78),.second=rgb(0xc9a24e),.trim=rgb(0xc9a24e),.trousers=rgb(0x33302e),.hair={.22f,.17f,.15f},.feather=rgb(0x8c2f3a),.lid=Lid::BEANIE,.skin={1.25f,1.16f,1.08f},.cast={.97f,1.04f,.94f}};
const Outfit BUILDER{.cut=Outfit::HIVIS,.cloth=rgb(0xe8641c),.second=rgb(0x2a2a2e),.trim=rgb(0xc9a24e),.trousers=rgb(0x2c2f38),.hair={1.7f,1.25f,.9f},.whisker=Whisker::WALRUS,.feather=rgb(0xf2c21b),.lid=Lid::HARDHAT,.skin={1.06f,.93f,.88f},.cast={1.05f,.97f,1.08f}};

// Which cut of show/figure/costumes.py an outfit is, and what goes with it.
inline string tailored(const Outfit& o){
    switch(o.cut){
        case Outfit::GOWN:return "gown";case Outfit::MORNING:return "tails";case Outfit::COCKTAIL:return "cocktail";
        case Outfit::FLAPPER:return "flapper";case Outfit::MIDDY:return "middy";case Outfit::CREW:return "crew";case Outfit::TWEED:return "tweed";case Outfit::ROLLNECK:return "rollneck";
        case Outfit::PARKA:return "parka";case Outfit::UNIFORM:return "uniform";case Outfit::HIVIS:return "hivis";
        default:return o.tuxedo?"tuxedo":o.hem<-.5f?"labcoat":"suit";
    }
}
inline figure::Attire attire(const Outfit& o){
    figure::Attire a;a.dye={o.cloth,o.second,o.trim,o.trousers};a.shoes=figure::Attire::OXFORD;
    if(o.cut==Outfit::CREW)a.shoes=figure::Attire::OWN;
    if(o.cut==Outfit::TWEED){a.shoes=figure::Attire::COURT;a.leather=o.trousers;}
    if(o.cut==Outfit::COCKTAIL||o.cut==Outfit::FLAPPER){a.shoes=figure::Attire::COURT;a.leather=o.second;a.gloved=true;a.kid=o.cut==Outfit::FLAPPER?V(o.second):V{.94f,.925f,.89f};}
    return a;
}
// How far down the forearm a long sleeve hides the arm, 0 where the arm is bare. A close sleeve has no room for it.
inline float wristed(const Outfit& o){
    switch(o.cut){case Outfit::ROLLNECK:return .90f;case Outfit::PARKA:case Outfit::UNIFORM:case Outfit::HIVIS:return .86f;case Outfit::TWEED:case Outfit::MORNING:case Outfit::SUIT:case Outfit::GOWN:return .80f;default:return 0;}
}
// Another person's face on the same bones: smooth enough that eyes, hair and hat go with it, and gone by the neck.
inline void recast(Mesh& g,size_t from,const Frame& head,V to){
    const float inv=1/dot(head.x,head.x);
    for(size_t i=from;i<g.v.size();i++){
        auto& v=g.v[i];V q=head.local(v.p.xyz)*inv;
        if(q.y<-150||q.y>330||hypotf(q.x,q.z)>260)continue;
        const float on=ss(-150,-88,q.y),jaw=ss(10,-62,q.y);
        const V r{q.x*mix(1.f,to.x*mix(1.f,to.z,jaw),on),q.y*mix(1.f,to.y,on),q.z*mix(1.f,.5f+.5f*to.x,on)};
        v.p.xyz=head.at(r);
    }
}
struct Nothing {void operator()(Mesh&,const Pose&)const{}};
// The clothes on a performer at t. They are hung once for every frame of the film. Slow motion (JF_SLOW, main.mm) also shows the
// moments between two frames: there they are hung on both, and shown on the way from one to the other.
inline bool slowly=false;
inline const vector<vector<V>>& worn(figure::Dresser& dresser,const Part& part,float t,const vector<figure::Slab>& floor){
    const int first=std::max(0,int(ceilf(part.era(t).x*30)));
    const figure::Dresser::Film pose=[&](int f){return part.pose(f/30.f);};
    if(!slowly)return dresser.at(int(roundf(t*30)),first,pose,floor);
    const int one=int(floorf(t*30));const float k=t*30-one;
    thread_local vector<vector<V>> way;
    way=dresser.at(one,first,pose,floor);
    auto& next=dresser.at(one+1,first,pose,floor);
    for(size_t i=0;i<way.size();i++)for(size_t j=0;j<way[i].size();j++)way[i][j]=mix(way[i][j],next[i][j],k);
    return way;
}
// Set by smooth.cpp: every performer's pose goes here and nothing is dressed.
inline std::function<void(const Part&,const Pose&,float)> watching;
// carry(g,pose): whatever this performer holds or wears on top.
template<class F=Nothing> void dressed(Mesh& g,const Part& part,const Outfit& outfit,float t,Moment m={},F carry={}){
    part.skirt=figure::on()&&outfit.cut!=Outfit::OWN?&figure::Look::costume(part.role,tailored(outfit)).skirt:nullptr;
    Pose p=part.pose(t);
    if(watching){watching(part,p,t);carry(g,p);return;}
    if(outfit.cut==Outfit::OWN&&figure::on()){
        vector<figure::Slab> floor{{Frame{{0,-100,0}},{9000,100,9000}}};
        auto& x=worn(*part.dresser,part,t,floor);
        figure::build(g,part.role,p,*part.dresser,x);
        carry(g,p);return;
    }
    if(figure::on()){
        vector<figure::Slab> floor{{Frame{{0,part.mark(t).at.y-100,0}},{9000,100,9000}}};
        auto& dresser=part.wearing(tailored(outfit));auto a=attire(outfit);const size_t before=g.v.size();
        auto& x=worn(dresser,part,t,floor);
        costumeSleeve=wristed(outfit);figure::build(g,part.role,p,dresser,x,nullptr,&a);costumeSleeve=0;
        p.lagX=12*part.feel(t)*sinf(pi*(part.score->beat(t)-.3f));p.lagY=9*part.feel(t)*sinf(tau*(part.score->beat(t)-.2f));
        Wear(g,part.role,p,outfit,m).head_();
        if(len(outfit.skin-V{1,1,1})>.01f)for(size_t i=before;i<g.v.size();i++){auto& v=g.v[i];const int kind=int(v.p.w+.5f);if(kind==SKIN||kind==LIP)v.c.xyz*=outfit.skin;}
        if(len(outfit.cast-V{1,1,1})>.001f)recast(g,before,p.skull(part.role),outfit.cast);
        carry(g,p);return;
    }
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
