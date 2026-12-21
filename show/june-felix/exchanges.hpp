#pragma once
#include "sight.hpp"

namespace jf {
// A reaction belongs to the other actor's line. Keep these movements in
// the time of the exchange, across the cuts. Pitch down is positive.
inline void exchanges(Action& a,const string& id){
    auto& j=a.actor[JUNE];auto& f=a.actor[FELIX];
    if(!j.visible||!f.visible)return;
    float t=a.time*30;
    auto& je=j.e;auto& fe=f.e;
    auto play=[&](float in,float at,float hold,float end){return bump(in,at,hold,end,t);};
    auto beat=[&](float frame,float length){return bell((t-frame)/length);};
    auto turn=[](Pose& p,float yaw,float pitch,float roll){
        auto& h=p.bone[HEAD];
        h=h.turn(Y,deg*yaw).turn(X,deg*pitch).turn(Z,deg*roll);
    };
    auto lean=[](Pose& p,float forward,float rise){
        V d=p.bone[CHEST].z*forward+Y*rise;
        for(auto k:{SPINE,CHEST,NECK,HEAD,CLAV_L,CLAV_R,UPPER_L,UPPER_R})
            p.bone[k].o+=d*(k==SPINE?.41f:k==CHEST?.78f:1.f);
        for(auto k:{ELBOW_L,ELBOW_R})p.bone[k].o+=d*.31f;
    };
    if(id=="02"&&t>773&&t<1068){
        // Concede “maybe”, weigh it, then bring “tonight” back to him.
        float maybe=play(780,801,811,831),now=play(872,904,927,947);
        je.knit*=1-.72f*maybe;
        je.wry-=.128f*maybe;
        je.squint+=.083f*maybe;
        je.arch+=.172f*beat(807,10);
        je.inner*=1-.4f*now;
        je.knit+=.149f*now;
        je.smile*=1-.55f*now;
        turn(j,0,1.42f*beat(812,6)-.91f*beat(825,7)+1.22f*beat(921,6),-1.84f*maybe);
        lean(j,8.5f*now,-1.4f*now);
        fixate(j,a.eyes(FELIX),.79f*play(867,875,934,946));
        // A little incredulity on “us?”. The next sentence is his
        // answer to his own question. He draws himself up to give it.
        float ask=play(955,972,981,995),answer=play(984,1009,1027,1062);
        fe.wide+=.148f*ask;
        fe.outer+=.24f*ask;
        fe.arch-=.169f*ask;
        fe.cheek+=.092f*answer;
        turn(f,0,-2.91f*ask+1.61f*beat(1017,7),2.82f*ask-.97f*answer);
        lean(f,5*ask-7*answer,5.14f*answer);
    }
    if(id=="03"&&t>1430){
        // She knows how the story ends. A raised finger on “once”,
        // then hold the question open without looking worried.
        float setup=play(1436,1460,1498,1518),wait=play(1477,1499,1526,1543);
        je.knit*=1-.91f*setup;
        je.frown*=1-.84f*setup;
        je.inner*=1-.51f*setup;
        je.arch-=.265f*wait;
        je.outer+=.175f*wait;
        je.wry-=.093f*wait;
        turn(j,0,-1.88f*beat(1499,10),1.42f*setup);
        fixate(j,a.eyes(FELIX),.82f*play(1479,1486,1529,1544));
        // “Time.” His answer comes out before he knows he's fallen
        // for it. Stop the sandwich midair. He loses the smile and
        // looks at her again just before she congratulates him.
        float answer=play(1506,1522,1528,1540);
        float caught=play(1528,1543,1569,1609);
        fe.knit*=1-.8f*answer;
        fe.smile*=1-.87f*caught;
        fe.wry+=.073f*answer;
        fe.inner+=.243f*caught;
        fe.outer+=.107f*caught;
        fe.arch+=.198f*caught;
        fe.blink=std::max(fe.blink,.944f*play(1537,1540,1541,1546));
        turn(f,-1.45f*caught,1.87f*beat(1525,5)-2.25f*caught,2.1f*caught);
        lean(f,4*answer-10.8f*play(1531,1547,1569,1604),-2.6f*caught);
        fixate(f,a.eyes(JUNE),.947f*play(1538,1544,1574,1607));
        // The other “congratulations” in the prologue costs her
        // something. Here she allows one corner of the smile to win.
        float dry=play(1544,1559,1639,1667),tip=play(1593,1605,1613,1632);
        je.inner*=1-.52f*dry;
        je.frown*=1-.91f*dry;
        je.knit*=1-.67f*dry;
        je.squint+=.082f*dry;
        je.wry-=.09f*dry+.111f*tip;
        je.smile+=.089f*dry+.12f*tip;
        je.cheek+=.087f*tip;
        turn(j,0,.93f*tip+1.67f*beat(1633,7),-2.22f*tip);
        fixate(j,a.eyes(FELIX),.78f*play(1600,1612,1646,1667));
    }
    if(id=="15"&&t>1690){
        // “Handsome?” He gives her the good side. She tries to keep
        // a straight face through “idiot”. He takes it as a yes.
        float pose=play(1712,1737,1755,1782),flat=play(1752,1767,1781,1797);
        float crack=play(1779,1796,1803,1821),yes=play(1830,1843,1852,1874);
        turn(f,4.25f*pose,-2.19f*pose+2.35f*beat(1850,5.3f),-3.16f*pose+1.98f*yes);
        lean(f,6.5f*pose-4.3f*yes,3.5f*pose);
        fe.wry+=.139f*pose;
        fe.arch+=.21f*pose;
        fe.smile*=1-.25f*beat(1779,11);
        fixate(f,a.eyes(JUNE),.75f*play(1721,1732,1801,1819));
        je.smile*=1-.8f*flat;
        je.cheek*=1-.74f*flat;
        je.squint+=.104f*crack;
        je.wry+=.127f*crack;
        je.smile+=.147f*crack;
        turn(j,1.72f*beat(1771,5)-2.64f*beat(1784,6),1.52f*beat(1788,5),-1.3f*flat);
        fixate(j,a.eyes(FELIX),.84f*play(1758,1764,1792,1813));
    }
    if(id=="16"&&t>1200&&t<1388){
        // After “nobody knows”, let the worry settle. The question
        // about the plane is quiet and direct. The accent is on “her”.
        float steady=play(1252,1283,1334,1386),her=beat(1305,6.8f);
        je.inner*=1-.47f*steady;
        je.knit+=.18f*steady;
        je.smile*=1-.87f*steady;
        je.squint+=.084f*her;
        je.arch+=.122f*her;
        fixate(j,a.eyes(FELIX),.916f*play(1258,1274,1338,1361));
        turn(j,0,1.77f*her-.93f*beat(1321,8),1.9f*steady);
        lean(j,6.3f*play(1271,1307,1329,1369),-1.7f*steady);
    }
}
} // namespace jf
