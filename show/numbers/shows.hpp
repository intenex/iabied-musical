#pragma once
#include "stage.hpp"
#include "rehearsal.hpp"
#include "hopes.hpp"
#include "quiz.hpp"
#include "alarm.hpp"
#include "sixteen.hpp"
#include "shut.hpp"
#include "lecture.hpp"
#include "nest.hpp"
#include "gods.hpp"
#include "gods-bench.hpp"
#include "jungle.hpp"
#include "actor.hpp"

namespace jf::numbers {
// Every flat of a song on one bench, to check the drawing and the sawing.
template<class Art> struct PaintShop:Show {
    Art art;
    float duration()const override{return 60;}
    int cast()const override{return 1;}
    int shot(float t)override{return int(t);}
    void build(Mesh& g,int,float t)override{
        int first=int(t+.01f)*12;
        for(int i=0;i<12&&first+i<int(art.pieces.size());i++){
            auto& q=art.pieces[first+i];float mm=560.f/std::max(q.w,q.h);
            art.flat(g,first+i,Frame{{(i%4-1.5f)*640,(1-i/4)*620.f-250,0}}.turn(Y,.16f),mm);
        }
        g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*4000,(v-.5f)*3000,-160},Paint(0x57443c),Q{},Z);});
    }
    Lens lens(float)override{Lens l;l.eye={0,60,5200};l.target={0,60,0};l.width=2900;l.focus=5200;l.aperture=0;return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.5f,.7f,.8f}),{1.7f,1.6f,1.45f},{0,0,0},2400);r.light.skyRGB={.5f,.5f,.55f};return r.light;}
};
// Each mood for a second, June and Felix side by side, close.
struct Faces:Show {
    Score S{"hopes-and-copes"};
    vector<Part> parts;
    Faces(){
        parts.emplace_back(JUNE,S,-1,1.f);parts.emplace_back(FELIX,S,-1,2.f);
        const Mood moods[]={CALM,DELIGHT,BEAM,SLY,ARCH,SCOLD,HOPE,PLEAD,SHOCK,WORRY,SORROW,TENDER,EARNEST,SMUG};
        int k=0;for(auto& p:parts){p.place(-5,{k?230.f:-230.f,k?-62.f:0.f,0},0);for(int i=0;i<14;i++)p.at(i-.6f).face(moods[i]).look({0,1300,4000}).over(.2f);k++;}
    }
    float duration()const override{return 14;}
    int cast()const override{return 3;}
    int shot(float t)override{return int(t);}
    void build(Mesh& g,int k,float t)override{
        if(k==2){g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*6000,v*4000,-900},Paint(0x6a5148),Q{},Z);});return;}
        dressed(g,parts[k],k?HOPEFUL[1]:DEBUNKER,t);
    }
    Lens lens(float)override{Lens l;l.target={0,1330,0};l.eye={0,1340,2600};l.width=aspect>1?1000:700;l.focus=2600;l.aperture=2;return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.35f,.35f,.87f}),{1.3f,1.16f,.98f},{0,1300,0},900);r.light.skyRGB={.2f,.19f,.21f};return r.light;}
};
// Everyone in the company, dressed for one show: lineup (No. 09), lineup-16, lineup-16b (the pictures on its wall).
struct Lineup:Show {
    const Outfit* wear[4];
    Score S{"hopes-and-copes"};
    vector<Part> parts;
    Lineup(const Outfit& a,const Outfit& b,const Outfit& c,const Outfit& d):wear{&a,&b,&c,&d}{
        int k=0;for(Role r:{JUNE,FELIX,OKAFOR,ADA}){parts.emplace_back(r,S,-1,1.f+k);auto& p=parts.back();p.place(-5,{(k-1.5f)*620.f,0,0},getenv("TURN")?float(atof(getenv("TURN"))):0.f); // TURN=3.14 shows their backs
            p.at(-1).arms(DOWN).face(DELIGHT).look({0,1300,4000}).over(.1f);p.at(1.f).arms(WELCOME).over(.4f);p.at(2.f).left(ALOFT).right(HIP).over(.4f);k++;}
    }
    float duration()const override{return 11;}
    int cast()const override{return 5;}
    int shot(float t)override{return t<3?0:int(t);} // from 3 s: each of them close, front then side
    void build(Mesh& g,int k,float t)override{
        if(k==4){g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*6000,v*4000,-900},Paint(0x6a5148),Q{},Z);});g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*6000,0,900-v*1800},Paint(0x4a3a38),Q{},Y);});return;}
        dressed(g,parts[k],*wear[k],t);
    }
    Lens lens(float t)override{
        Lens l;l.target={0,790,0};l.eye={0,900,5200};l.width=3400;l.focus=5200;l.aperture=2;
        if(t>=3){int k=int(t-3)/2;bool side=int(t-3)%2;V p{(k-1.5f)*620.f,k==0?1370.f:k==1?1370.f:k==2?1340.f:900.f,0};l.target=p;l.eye=p+(side?V{1500,40,900}:V{0,30,1750});l.width=620;l.focus=1750;}
        return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.35f,.45f,.87f}),{1.5f,1.36f,1.18f},{0,900,0},2000);r.light.skyRGB={.24f,.23f,.25f};return r.light;}
};
// Every cut there is, four at a time, through the poses that ask most of a sleeve: arms up, up high, forward, crossed, a finger to the lips.
// Look at the wrists: nothing may end in mid-air, tear, or come through. Four seconds a group: 0-4 s, 4-8 s, ...
struct Fitting:Show {
    struct Guest {Role role;const Outfit* wear;};
    static constexpr int ROW=4;static constexpr float EACH=4;
    vector<Guest> guests{{JUNE,&DEBUNKER},{JUNE,&PROFESSOR},{JUNE,&MOM},{JUNE,&EVERYDAY},{FELIX,&CROONER},{FELIX,&SKEPTIC},{FELIX,&STUDENT},{FELIX,&BUILDER},
        {OKAFOR,&BUTLER},{OKAFOR,&CHEMIST},{OKAFOR,&GROOM},{OKAFOR,&OFFICER},{ADA,&STAGEHAND},{ADA,&SAILOR},{ADA,&KID},{ADA,&EVERYDAY},{FELIX,&DAD},{FELIX,&EVERYDAY},{OKAFOR,&EVERYDAY},{JUNE,&HOSTESS}};
    Score S{"hopes-and-copes"};
    vector<Part> parts;
    Fitting(){
        int k=0;for(auto& q:guests){
            parts.emplace_back(q.role,S,-1,1.f+k);auto& p=parts.back();const float t=k/ROW*EACH;
            p.place(-5,{(k%ROW-1.5f)*860.f,0,0},0);
            p.at(-1).arms(DOWN).face(DELIGHT).look({0,1300,4000}).over(.1f);
            p.at(t+.1f).arms(VEE).over(.4f);p.at(t+1.0f).arms(HIGH).over(.4f);p.at(t+1.8f).left(STOPIT).right(AHEAD).over(.4f);p.at(t+2.6f).arms(FOLD).over(.4f);p.at(t+3.3f).left(HIP).right(HUSHED).over(.4f);k++;
        }
    }
    float duration()const override{return EACH*((guests.size()+ROW-1)/ROW);}
    int cast()const override{return ROW+1;}
    int shot(float t)override{return int(t/EACH);}
    void build(Mesh& g,int k,float t)override{
        if(k==ROW){g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*7000,v*4000,-900},Paint(0x6a5148),Q{},Z);});return;}
        size_t i=std::min(int(t/EACH),int(guests.size()-1)/ROW)*ROW+k;if(i<guests.size())dressed(g,parts[i],*guests[i].wear,t);
    }
    Lens lens(float)override{Lens l;l.target={0,1190,0};l.eye={0,1240,5200};l.width=3700;l.focus=5200;l.aperture=2;return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.35f,.45f,.87f}),{1.5f,1.36f,1.18f},{0,900,0},2300);r.light.skyRGB={.24f,.23f,.25f};return r.light;}
};
// The gesture book: every pose in puppet.hpp (and the ones a song keeps to itself), held by the four performers, one a second.
// Judge each by eye: is it what a person does? `look.sh NAME poses "0.8 1.8 2.8 ..."`
struct Poses:Show {
    vector<Arms> book{HEARTS,CLASP,SELFHUG,BELLY,WAITING,FOLD, HUG,PAW,CHESTED,HEART,HIP,SHRUG,WELCOME,OFFER,PRESENT,BESIDE, WAG,HOLDUP,AHEAD,STOPIT,CUP,HUSHED, TIP,TINY,FRAME,CUE,SPECS,PRESS,
        Arms{HEART,WELCOME},Arms{HIP,WAG},Arms{TEMPLE,FOLD_OVER},Arms{THUMBS,HIP},Arms{GUARD,GUARD},Arms{CLAWED,CLAWED}, Arms{ASIDE_UP,HIP},Arms{SHOWN,HIP},Arms{THUMBOVER,DOWN},Arms{EASY,EASY},Arms{ASIDE,HIP},Arms{SPREAD,SPREAD}};
    static constexpr const Outfit* WEAR[4]={&EVERYDAY,&EVERYDAY,&EVERYDAY,&EVERYDAY};
    Score S{"hopes-and-copes"};
    vector<Part> parts;
    Poses(){
        const Role who[4]={JUNE,FELIX,OKAFOR,ADA};
        for(int k=0;k<4;k++){
            parts.emplace_back(who[k],S,-1,1.f+k);auto& p=parts.back();p.place(-5,{(k-1.5f)*760.f,0,0},0);p.at(-1).arms(DOWN).face(BEAM).look({0,1300,4000}).over(.1f);
            for(size_t i=0;i<book.size();i++)p.at(i+.05f).arms(book[i]).over(.4f);
        }
    }
    float duration()const override{return float(book.size());}
    int cast()const override{return 5;}
    int shot(float)override{return 0;}
    void build(Mesh& g,int k,float t)override{
        if(k==4){g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*7000,v*4000,-900},Paint(0x6a5148),Q{},Z);});return;}
        dressed(g,parts[k],*WEAR[k],t);
    }
    Lens lens(float)override{Lens l;l.target={0,1130,0};l.eye={0,1200,5200};l.width=3050;l.focus=5200;l.aperture=2;return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.35f,.45f,.87f}),{1.5f,1.36f,1.18f},{0,900,0},2300);r.light.skyRGB={.24f,.23f,.25f};return r.light;}
};
inline std::unique_ptr<Show> open(const string& name){
    if(name=="poses")return std::make_unique<Poses>();
    if(name=="fitting")return std::make_unique<Fitting>();
    if(name=="rehearsal")return std::make_unique<Rehearsal>();
    if(name=="hopes-and-copes")return std::make_unique<Hopes>();
    if(name=="lineup")return std::make_unique<Lineup>(HOSTESS,SKEPTIC,ANNOUNCER,STAGEHAND);
    if(name=="lineup-16")return std::make_unique<Lineup>(LADY,CROONER,BUTLER,SAILOR);
    if(name=="lineup-16b")return std::make_unique<Lineup>(REPORTER,CROONER,CHEMIST,SAILOR);
    if(name=="lineup-16c")return std::make_unique<Lineup>(PASSENGER,CROONER,MILLIONAIRE,SAILOR);
    if(name=="lineup-16d")return std::make_unique<Lineup>(BRIDE,CROONER,GROOM,SAILOR);
    if(name=="lineup-16e")return std::make_unique<Lineup>(BRIDE,CROONER,OFFICIAL,SAILOR);
    if(name=="lineup-18")return std::make_unique<Lineup>(MOM,DAD,OFFICER,KID);
    if(name=="lineup-18b")return std::make_unique<Lineup>(SOLDIER,BUILDER,OFFICER,KID);
    if(name=="lineup-04")return std::make_unique<Lineup>(PROFESSOR,STUDENT,BUTLER,SAILOR);
    if(name=="aviary")return std::make_unique<Aviary>();
    if(name=="correct-nest")return std::make_unique<Correct>();
    if(name=="crew")return std::make_unique<Crew>();
    if(name=="and-yet")return std::make_unique<Gods>();
    if(name=="bench-gods")return std::make_unique<GodsBench>();
    if(name=="paint-gods")return std::make_unique<PaintShop<GodsArt>>();
    if(name=="paint-nest")return std::make_unique<PaintShop<NestArt>>();
    if(name=="faces")return std::make_unique<Faces>();
    if(name=="paint-hopes")return std::make_unique<PaintShop<HopesArt>>();
    if(name=="could-a-superintelligence-do-that")return std::make_unique<Quiz>();
    if(name=="paint-quiz")return std::make_unique<PaintShop<QuizArt>>();
    if(name=="i-dont-want-to-be-alarmist")return std::make_unique<Alarm>();
    if(name=="shut-row")return std::make_unique<StadiumRow>();
    if(name=="shut-gap")return std::make_unique<GapFilled>();
    if(name=="shut-front")return std::make_unique<FrontRows>();
    if(name=="shut-alone")return std::make_unique<Alone>();
    if(name=="shut-walk")return std::make_unique<Marchers>();
    if(name=="sixteen-results")return std::make_unique<Returned>();
    if(name=="sixteen-first")return std::make_unique<Leaving>(Leaving::OLD);
    if(name=="sixteen-second")return std::make_unique<Leaving>(Leaving::SHE);
    if(name=="sixteen-last")return std::make_unique<Leaving>(Leaving::HE);
    if(name=="sixteen-all")return std::make_unique<Leaving>(Leaving::EVERYBODY); // to look at
    if(name=="sixteen-shade")return std::make_unique<LeavingShade>();
    if(name=="grown-actor")return std::make_unique<Actor>();
    if(name=="ice-cream")return std::make_unique<Jungle>(); // 59.16-63.12 only
    if(name=="go-hard")return std::make_unique<Lecture>();
    if(name=="paint-lecture")return std::make_unique<PaintShop<LectureArt>>();
    if(name=="paint-alarm")return std::make_unique<PaintShop<AlarmArt>>();
    throw std::runtime_error("No show called "+name);
}
} // namespace jf::numbers
