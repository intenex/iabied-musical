#pragma once
#include "finger-motion.hpp"
#include "sight.hpp"

namespace jf {
// Short physical counterpoints under the existing spoken performance.
// Keep each hand in shoulder space during the walk. Move the wrist along
// an elbow arc and articulate the fingers relative to the resulting palm.
inline void palms(Action& a,bool pet){
    float t=a.time;
    auto& actor=a.actor[FELIX];
    Frame chest=actor.bone[CHEST];
    for(int i:{0,1}){
        float s=i?-1.f:1.f;
        float u=t-(pet?8.471f:2.941f)+(pet?-.047f:.068f)*s;
        float hold=pet?bump(-.754f,-.281f,.53f,1.151f,u):bump(-.526f,-.096f,.377f,.872f,u);
        if(hold<=0)continue;
        auto& upper=actor.bone[i?UPPER_R:UPPER_L];
        Gesture hand(actor,i);
        float flick=bell((u-.067f)/.212f)-.62f*bell((u-.34f)/.176f);
        float raise=pet?29+23*flick+13*s:15+19*flick+14*s;
        V offset=pet?V{-s*84,raise,224}:V{s*(65+14*flick),raise,251};
        V up=pet?Y+s*(.14f*X):V{.133f*s,.23f,-1};
        V point=pet?V{-.125f*s,-.319f-.177f*flick,1}:V{.238f*s,1,.166f};
        Frame pose=Frame::look(upper.o+chest.dir(offset),chest.dir(point),chest.dir(up));
        hand.solve(pose,hold,chest.dir({s*.484f,-1,.06f}));
        if(pet&&i==0)hand.shift(Y*(22*bell((t-7.668f)/.129f)),.341f);
        HandShape relaxed;
        if(pet)relaxed.read(hand.finger,hand.wrist);
        for(int d=0;d<4;d++){
            float x=s*(d*17.84f-26.7f);
            float shortness=d==3?11:d==1?-2:2;
            float reach=71+(!d?2:0)-shortness*.67f;
            float y=2.8f-1.33f*d;
            if(pet){
                // The playful paw leads with the knuckles. Let the
                // shorter fingers curl a little further, in sequence.
                float wave=bell((u-.067f-.026f*d)/.212f)-.62f*bell((u-.34f-.022f*d)/.176f);
                float proximal=(39+2.7f*d+4*wave)*deg;
                float hinge=(48+3.2f*d+6*wave)*deg;
                auto ray=[&](float a){return unit(V{x*.0011f,-sinf(a),cosf(a)});};
                V base={x,y,reach};
                V first=base+ray(proximal)*(d==1?35.f:d==3?26.5f:33.f);
                V second=first+ray(proximal+hinge)*(d==1?23.f:d==3?17.f:21.f);
                V tip=second+ray(proximal+1.662f*hinge)*(d==1?18.f:d==3?15.f:17.f);
                hand.shape(d,1,base,first,second,tip);
            }else{
                float fan=s*(d-1.47f)*7;
                hand.shape(d,hold,{x,y,reach},{x+fan*.58f,y-1,reach+34-.53f*shortness},
                           {x+fan*.91f,y-5-.79f*d,reach+55-shortness},
                           {x+fan*1.19f,y-12-2*d,reach+71-shortness});
            }
        }
        if(pet){
            hand.shape(4,1,{-21*s,-6,15},{-32*s,-22,34},{-34*s,-31,58},{-25*s,-41,74});
            HandShape paw;
            paw.read(hand.finger,hand.wrist);
            HandShape::between(relaxed,paw,hold,hold).write(hand.finger,hand.wrist);
        }else hand.shape(4,hold,{-23*s,-6,16},{-45*s,-19,38},{-62*s,-19,54},{-77*s,-15,68});
    }
}
template<class Aim>
inline void counterpoint(Action& a,const string& id,Aim aim){
    auto& f=a.actor[FELIX];auto& j=a.actor[JUNE];
    float t=a.time;
    if(id=="04"){
        auto& laptop=a.prop[LAPTOP].model;
        float glance=bump(17.821f,18.329f,19.01f,19.641f,t);
        float quote=bell((t-19.821f)/.235f);
        float joke=bump(19.11f,19.719f,20.52f,21.113f,t);
        aim(FELIX,laptop.at({0,143,-97}),-.061f,-.116f,.656f*glance,glance,.04f);
        aim(FELIX,a.eyes(JUNE),.156f,.093f-.057f*quote,.916f*joke,joke,.121f);
        f.e.arch+=.34f*joke;
        f.e.wry+=.167f*quote;f.e.smile+=.084f*joke;
        float deadpan=bump(19.914f,20.476f,22.292f,23.14f,t);
        j.e.smile*=1-.94f*deadpan;
        j.e.droop+=.13f*deadpan;
        j.e.blink=mix(j.e.blink,bump(20.37f,20.53f,20.664f,20.871f,t),deadpan);
        j.e.arch+=.225f*bell((t-21.32f)/.425f);
        j.e.wry+=.059f*deadpan;
        aim(JUNE,a.eyes(FELIX),-.168f,.068f,.681f*deadpan,.981f*deadpan,-.046f);
    }
    if(id=="07"){
        palms(a,true);
        float proud=bump(7.132f,7.967f,9.051f,9.718f,t);
        float shrug=bell((t-8.756f)/.24f);
        aim(FELIX,a.eyes(JUNE),.122f,-.081f,.859f*proud,.993f*proud,.117f);
        f.e.smile+=.38f*proud;f.e.frown*=1-proud;
        f.e.cheek+=.073f*proud;
        f.e.arch+=.235f*proud;
        f.e.inner+=.114f*proud;
        f.e.wide+=.216f*shrug;
        float seek=bump(14.181f,14.891f,16.188f,16.878f,t);
        f.e.wry+=.18f*seek;
        f.e.blink=std::max(f.e.blink,bump(14.455f,14.544f,14.644f,14.773f,t));
        aim(FELIX,a.eyes(JUNE),.076f,-.111f,.714f*seek,.96f*seek,.066f);
        float kind=bump(40.34f,40.92f,42.93f,43.74f,t);
        aim(JUNE,a.eyes(FELIX),-.126f,.073f,.73f*kind,.993f*kind,-.09f);
        j.e.smile+=.174f*kind;j.e.inner+=.091f*kind;
    }
    if(id!="08")return;
    palms(a,false);
    float insist=bump(2.19f,2.698f,3.418f,3.98f,t);
    aim(FELIX,a.eyes(JUNE),.23f,-.118f,.792f*insist,.95f*insist,.098f);
    f.e.arch+=.166f*insist;f.e.cheek+=.131f*insist;
    float step=bell((t-15.295f)/.163f)+bell((t-15.871f)/.174f);
    float challenge=bump(14.103f,14.652f,16.135f,16.727f,t);
    float leap=bump(17.63f,18.311f,19.229f,19.689f,t);
    aim(FELIX,a.eyes(JUNE),-.132f,.083f*step,(challenge+leap)*.85f,(challenge+leap)*.947f,-.052f);
    f.e.knit+=.425f*leap;f.e.wide+=.26f*leap;
    f.e.arch+=.213f*step;
    if(t>=16.4f&&t<18.1f)a.shot={CLOSE,16.4f,18.1f,JUNE,FELIX,-1,.246f};
    if(t>=18.1f&&t<19.8f)a.shot={SINGLE,18.1f,19.8f,FELIX,JUNE,-1,.33f};
    float admit=bump(16.34f,16.66f,17.679f,18.23f,t);
    j.e.inner+=.276f*admit;j.e.cheek*=1-.641f*admit;
    aim(JUNE,a.eyes(FELIX),-.122f,.069f,.78f*admit,.912f*admit,-.061f);
    // A sailboat in the print over the bookshelf catches his eye.
    if(t>=27.49f&&t<28.83f)a.shot.end=28.83f;
    if(t>=28.83f&&t<31.683f)a.shot={INSERT,28.83f,31.683f,-1,-1,-1,.534f};
    if(t>=31.683f&&t<41.44f)a.shot.start=31.683f;
    if(t>=43.14f)a.shot={CLOSE,43.14f,45.58f,JUNE,FELIX,-1,.61f};
    constexpr V sea={-2040,1324,-1960};
    float glance=bump(28.532f,29.411f,30.904f,31.85f,t);
    aim(FELIX,sea,.16f,.09f,.97f*glance,bump(28.541f,28.89f,31.294f,31.644f,t),.093f);
    f.e.blink=std::max(f.e.blink,bump(28.76f,28.854f,28.901f,29.025f,t));
    float pause=bump(34.81f,35.616f,36.581f,37.239f,t);
    j.e.cheek*=1-.43f*pause;j.e.wry+=.144f*pause;
    float grim=bump(42.66f,43.301f,44.931f,45.969f,t);
    j.e.smile*=1-.937f*grim;
    j.e.frown+=.137f*grim;j.e.inner+=.177f*grim;
    aim(JUNE,a.eyes(FELIX),-.107f,.08f,.813f*grim,.99f*grim,-.071f);
}
} // namespace jf
