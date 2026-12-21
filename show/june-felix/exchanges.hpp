#pragma once
#include "sight.hpp"
#include "gesture.hpp"

namespace jf {
// “Then I'll go first.” He tries out the gesture here at the table.
// Let the index lead. The other fingers open as the hand comes up
// beside his face. The fingers soften before the elbow comes down.
inline void volunteer(Pose& p,float frame){
    float take=bump(1431,1459,1477,1502,frame);
    if(take<=0)return;
    Gesture hand(p,0);
    auto& shoulder=p.bone[UPPER_L].o;
    Frame seat=Frame::look(shoulder,p.bone[CHEST].z*V{1,0,1});
    float rise=bell((frame-1462)/7.3f);
    // Take the hand around the cheek on both arcs. In the close
    // angle a straight lift puts the index across the last word.
    float away=bump(1431,1443,1490,1502,frame);
    hand.shift(seat.x*(62*away),.53f);
    V palm=seat.at({93+6*rise,81+12*rise,167-8*rise});
    auto goal=Frame::look(palm,seat.dir({.188f,1,.16f}),seat.dir({.16f,0,-1}));
    hand.solve(goal,take,seat.dir({.43f,-1,.14f}));
    const auto& w=hand.wrist;
    for(int j=0;j<5;j++){
        auto& finger=hand.finger[j];
        float delay=j==4?1.f:j*1.41f;
        float reach=bump(1435+delay,1454+delay,1478-delay,1499-delay,frame);
        V old=finger[0].xyz,now=old;
        for(int k=1;k<4;k++){
            V d=finger[k].xyz-old;
            old=finger[k].xyz;
            V q=unit(V{dot(d,w.x),dot(d,w.y),dot(d,w.z)});
            if(j==4){
                V open=k==1?V{-.5f,-.28f,.82f}:k==2?V{-.53f,-.4f,.75f}:V{-.36f,-.46f,.82f};
                q=unit(mix(q,open,reach));
            }else{
                // Uncurl around the knuckle. Interpolating a fingertip
                // through the palm would shorten the finger mid-turn.
                float bend=atan2f(-q.y,q.z);
                if(bend<-.5f)bend+=tau;
                float soft=(.027f+.027f*j)*k+.034f*rise;
                float x=mix(q.x,(j-1.5f)*.112f,reach);
                float length=root(1-x*x);
                bend=mix(bend,soft,reach);
                q={x,-length*sinf(bend),length*cosf(bend)};
            }
            now+=w.dir(q)*len(d);
            finger[k].xyz=now;
        }
    }
}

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
    if(id=="01"&&t>1572&&t<2180){
        // He drops into his best trailer voice. A single brow and a
        // held chin on “everyone”. She won't join in the joke.
        float quote=play(1583,1606,1690,1711),end=play(1640,1661,1688,1701);
        fe.inner*=1-.85f*quote;
        fe.outer*=1-.46f*quote;
        fe.knit+=.277f*quote;
        fe.squint+=.184f*quote;
        fe.arch-=.423f*end;
        fe.wry+=.136f*end;
        turn(f,1.43f*quote,3.21f*quote-2.33f*end+1.67f*beat(1685,6),-2.09f*quote);
        float answer=play(1689,1711,1946,1976),push=play(1840,1872,1952,1982);
        je.inner*=1-.61f*answer;
        je.knit+=.19f*answer+.147f*push;
        je.squint+=.093f*answer;
        je.smile*=1-.85f*answer;
        lean(j,11*push,-1.88f*push);
        turn(j,0,1.56f*beat(1741,8)+1.82f*beat(1954,7),-1.38f*push);
        fixate(j,a.eyes(FELIX),.84f*play(1696,1713,1784,1804));
        // When he repeats the line for real, the laugh runs out.
        // The cheeks fall first. One corner hangs on a beat longer.
        float doubt=play(2081,2112,2144,2179);
        fe.cheek*=1-.84f*play(2074,2098,2144,2179);
        fe.smile*=1-.83f*doubt;
        fe.wry+=.111f*beat(2108,11);
        fe.inner+=.31f*doubt*(1-sat(fe.inner));
        fe.squint*=1-.61f*doubt;
        turn(f,0,-1.34f*beat(2098,8)+1.77f*doubt,1.91f*doubt);
        fixate(f,a.eyes(JUNE),.84f*play(2085,2096,2143,2177));
    }
    if(id=="02"&&t>713&&t<799){
        // A puff of disbelief, a look at her, then he shrugs it off.
        float puff=beat(730,5),dismiss=play(716,727,773,795);
        fe.inner*=1-.82f*dismiss;
        fe.outer*=1-.37f*dismiss;
        fe.knit*=1-.54f*dismiss;
        fe.wide*=1-.85f*dismiss;
        fe.squint+=.225f*puff+.067f*dismiss;
        fe.frown*=1-.72f*dismiss;
        fe.wry+=.126f*play(735,743,766,783);
        fe.smile+=.127f*play(739,750,772,791);
        fe.cheek+=.146f*dismiss;
        turn(f,-4.1f*puff,1.16f*puff-3.03f*beat(746,7),2.38f*beat(750,11));
        fixate(f,a.eyes(JUNE),.76f*play(736,742,766,787));
    }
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
    if(id=="19"&&t>1396&&t<1535){
        // The breath after “then” gives him a moment to decide. He
        // looks back up at her before his hand reaches its full height.
        float decide=play(1434,1455,1486,1515);
        fe.frown*=1-.82f*decide;
        fe.inner+=.19f*decide;
        fe.wry+=.072f*beat(1475,13);
        fe.cheek+=.083f*decide;
        turn(f,0,-2.04f*decide+1.41f*beat(1462,5),-.92f*decide);
        fixate(f,a.eyes(JUNE),.92f*play(1434,1445,1493,1515));
        volunteer(f,t);
        float ease=play(1460,1498,1516,1534);
        je.knit*=1-.83f*ease;
        je.wry-=.062f*ease;
        je.cheek+=.084f*ease;
        fixate(j,a.eyes(FELIX),.9f*play(1398,1419,1508,1529));
    }
}
} // namespace jf
