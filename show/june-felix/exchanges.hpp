#pragma once
#include "sight.hpp"
#include "gesture.hpp"

namespace jf {
inline void unfold(Gesture& hand,int j,float reach,float curl,float spread){
    const auto& w=hand.wrist;
    auto& finger=hand.finger[j];
    float s=hand.side?-1.f:1.f;
    V old=finger[0].xyz,now=old;
    for(int k=1;k<4;k++){
        V d=finger[k].xyz-old;
        old=finger[k].xyz;
        V q=unit(V{dot(d,w.x),dot(d,w.y),dot(d,w.z)});
        if(j==4){
            V open=k==1?V{-.5f*s,-.28f,.82f}:k==2?V{-.53f*s,-.4f,.75f}:V{-.36f*s,-.46f,.82f};
            q=unit(mix(q,open,reach));
        }else{
            // Uncurl around the knuckle. Interpolating a fingertip
            // through the palm would shorten the finger mid-turn.
            float bend=atan2f(-q.y,q.z);
            if(bend<-.5f)bend+=tau;
            float soft=(.027f+.027f*j)*k+curl;
            float x=mix(q.x,s*(j-1.5f)*spread,reach);
            float length=root(1-x*x);
            bend=mix(bend,soft,reach);
            q={x,-length*sinf(bend),length*cosf(bend)};
        }
        now+=w.dir(q)*len(d);
        finger[k].xyz=now;
    }
}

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
    for(int j=0;j<5;j++){
        float delay=j==4?1.f:j*1.41f;
        float reach=bump(1435+delay,1454+delay,1478-delay,1499-delay,frame);
        unfold(hand,j,reach,.034f*rise,.112f);
    }
}

// “That's the idea.” His left hand stays on the door. He starts a
// shrug with the other shoulder, half offers the palm and thinks
// better of it. Okafor is still considering his answer as it falls.
inline void unsure(Pose& f,float t){
    float take=bump(489,514,574,598,t);
    if(take<=0)return;
    Gesture hand(f,1);
    auto chest=f.bone[CHEST];
    float shoulder=bump(500,518,527,550,t);
    float offer=bump(503,529,536,579,t);
    float accent=bell((t-532)/6.8f);
    f.bone[UPPER_R].o+=Y*(16*shoulder);
    f.bone[CLAV_R].o+=Y*(9*shoulder);
    V wrist=chest.at({-222+56*offer,-246+311*offer+19*accent,138+39*offer});
    Frame goal=Frame::look(wrist,chest.dir({-.136f+.731f*offer,-.69f+1.22f*offer,1}),
                          chest.dir({-.96f+.67f*offer,.26f-1.21f*offer,.1f}));
    hand.solve(goal,take,chest.dir({-.75f,-1,-.26f}));
    for(int j=0;j<5;j++){
        float wait=j==4?1.3f:j*1.12f;
        float reach=bump(504+wait,527+wait,559-wait,583-wait,t);
        unfold(hand,j,reach,.132f+.064f*j-.066f*accent,.09f);
    }
}

// A reaction belongs to the other actor's line. Keep these movements in
// the time of the exchange, across the cuts. Pitch down is positive.
template<class Aim>
inline void exchanges(Action& a,const string& id,Aim aim){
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
    if(id=="05"&&t>751&&t<1009){
        // The spoon has cleared his mouth. Hold the last mouthful
        // against one cheek as he tries to justify the ice cream.
        float full=play(753,771,788,809),defend=play(765,781,805,823);
        float reward=beat(797,6.7f),tired=play(811,826,842,868);
        fe.cheek+=.134f*full;
        fe.side+=.162f*full;
        fe.wry+=.057f*full;
        fe.wide*=1-.52f*defend;
        fe.inner*=1-.43f*defend;
        fe.arch-=.264f*reward;
        fe.droop+=.189f*tired;
        turn(f,1.8f*defend,-3.8f*defend+2.7f*reward+3.f*tired,-2.2f*tired);

        // June asks the follow-up as if it were a serious question.
        // Let one brow rise on “kids” and hold his eye for the answer.
        float ask=play(834,854,896,918);
        je.smile*=1-.7f*ask;
        je.frown*=1-.56f*ask;
        je.cheek*=1-.32f*ask;
        je.wry*=1-.51f*ask;
        je.inner*=1-.38f*ask;
        je.squint+=.094f*play(857,870,882,899);
        turn(j,1.63f*ask,-1.95f*beat(873,8)+2.13f*beat(895,6),2.17f*ask);
        fixate(j,a.eyes(FELIX),.932f*play(831,842,983,1007));

        // His laugh gives him away before “cope”. Let the tired smile
        // reach his eyes again on “the one I've got”.
        float fond=play(949,966,986,1007);
        fe.cheek+=.108f*fond;
        fe.squint+=.142f*fond;
        fe.frown*=1-.67f*fond;
        fe.wry+=.077f*fond;
        turn(f,-2.16f*fond,-2.37f*beat(966,6.4f)+1.81f*beat(981,5.8f),1.46f*fond);
        fixate(f,a.eyes(JUNE),.929f*play(909,922,986,1008));
    }
    if(id=="06"&&t>573&&t<716){
        // Seven thirteens. Keep the laugh up in his cheeks as the
        // lips find the first O. The second answer stings a little.
        float okay=play(606,613,616,622);
        float wince=play(636,651,664,687),ouch=beat(654,6.7f);
        fe.smile*=1-.31f*okay-.71f*wince;
        fe.pucker+=.206f*okay;
        fe.funnel+=.148f*okay;
        fe.wry+=.094f*beat(625,8)-.127f*wince;
        fe.inner+=.09f*wince;
        fe.arch-=.137f*wince;
        fe.knit+=.173f*ouch;
        fe.squint+=.226f*ouch;
        fe.wide*=1-wince;
        fe.cheek+=.068f*ouch;
        turn(f,1.39f*wince,-2.48f*ouch+1.26f*beat(667,6),3.92f*wince);
        lean(f,-6.9f*ouch,-3.14f*beat(661,8));
        // She sees the wince before she lets him see her smile.
        fixate(j,a.eyes(FELIX),.81f*play(581,600,670,691));
        je.wry-=.087f*play(636,651,664,692);
        je.arch+=.135f*beat(641,13);
        fixate(f,a.eyes(JUNE),.84f*play(661,675,691,713));
    }
    if(id=="07"&&t>351&&t<549){
        // The laugh gives him time to invent an answer. He tries it
        // out on her, savours “excellent” and lands the chin on “points”.
        float laugh=beat(426,4.6f),boast=play(443,457,469,481);
        float point=beat(483,5.9f),waiting=play(487,496,508,529);
        fe.squint+=.29f*laugh+.234f*boast+.102f*beat(489,6);
        fe.cheek+=.174f*laugh+.115f*boast;
        fe.droop+=.163f*boast+.13f*waiting;
        fe.inner*=1-.71f*boast-.52f*waiting;
        fe.outer*=1-.33f*boast;
        fe.arch*=1-.55f*beat(452,7)-.56f*waiting;
        fe.wry+=.104f*beat(464,6);
        turn(f,1.37f*boast,.95f*laugh-2.23f*boast+3.25f*point,
             2.97f*boast-1.17f*point);
        // She almost lets the joke through. Hold his eye as she names
        // what he is doing. The smile falls out of his cheeks in reply.
        float know=play(357,372,387,410),answer=play(486,499,519,541);
        je.arch-=.256f*know;
        je.inner*=1-.33f*know-.38f*answer;
        je.squint+=.134f*know+.193f*beat(494,6.7f);
        je.smile*=1-.48f*answer;
        je.knit+=.184f*beat(515,8);
        fe.smile*=1-.68f*play(507,519,532,548);
        fe.cheek*=1-.61f*play(506,516,531,547);
        fixate(j,a.eyes(FELIX),.922f*play(360,376,525,541));
        fixate(f,a.eyes(JUNE),.924f*play(488,500,523,540));
    }
    if(id=="09"&&t>930&&t<1024){
        // "Oh no." One eyebrow gets there before the grin comes back.
        float oh=play(959,967,973,980);
        float no=play(978,983,989,996);
        fe.smile*=1-.269f*oh-.106f*no;
        fe.wry+=.112f*play(980,993,999,1018);
        fe.arch+=.214f*play(967,981,992,1016);
        fe.inner+=.151f*beat(985,8);
        fixate(f,a.eyes(JUNE),.89f*play(962,978,1002,1023));
        turn(f,-1.7f*no,1.24f*beat(973,4.4f),-2.88f*play(971,985,996,1016));
    }
    if(id=="10"&&t>324&&t<858&&a.actor[OKAFOR].visible){
        // He is proud of the offer until “smarter than you?” The
        // question takes a moment to land. He looks down in the
        // pause and tries to recover his smile as he faces Okafor.
        float proud=play(327,348,361,412),listen=play(465,491,553,675);
        float doubt=play(501,517,548,597),glance=beat(502,7);
        fe.smile*=1-.37f*proud-.74f*listen;
        fe.wry+=.139f*doubt;
        fe.squint*=1-.77f*listen;
        fe.outer*=1-.66f*listen;
        fe.inner+=.171f*doubt;
        fe.arch-=.25f*doubt;
        fe.droop+=.129f*glance;
        turn(f,-2.13f*glance,2.9f*glance+1.78f*beat(539,8),-2.91f*doubt);
        V eyes=a.eyes(OKAFOR);
        fixate(f,eyes-Y*(171*glance),.85f*play(467,487,550,580));
        unsure(f,t);
        // A polite laugh at the boss story dies on “needed me”.
        float needed=play(677,720,800,852);
        fe.smile*=1-.82f*needed;
        fe.knit+=.123f*needed;
        fe.cheek+=.085f*beat(666,9);
        turn(f,0,1.46f*beat(670,7)-1.78f*beat(802,8),1.29f*needed);
    }
    if(id=="10"&&t>1781&&t<1956){
        // Watching its thoughts. His first answer is to himself.
        // During the blink he starts seeking confirmation from June.
        float wish=play(1792,1815,1834,1864),ask=play(1834,1855,1898,1937);
        fe.smile*=1-.69f*wish-.63f*ask;
        fe.inner+=.218f*ask;
        fe.arch-=.162f*beat(1881,10);
        fe.wide+=.136f*ask;
        fe.knit*=1-.55f*ask;
        turn(f,-12.7f*ask,-1.81f*beat(1861,7)+1.71f*beat(1882,8),2.53f*ask);
        lean(f,8.9f*ask,1.92f*wish);
        fixate(f,a.eyes(JUNE),.991f*play(1833,1845,1908,1933));
    }
    if(id=="11"&&t>682&&t<853){
        // She has caught the pronoun before he can finish the sentence.
        float catchIt=play(688,704,719,730),our=play(712,728,745,774);
        je.outer+=.232f*catchIt;
        je.arch+=.287f*catchIt+.177f*our;
        je.wide+=.123f*catchIt;
        je.squint+=.127f*play(733,744,773,794);
        je.inner*=1-.226f*our;
        je.wry-=.118f*our;
        turn(j,1.96f*our,-2.16f*catchIt+1.33f*beat(735,5),1.63f*our);
        fixate(j,a.eyes(FELIX),.954f*play(691,697,783,816));

        // The word stops him. His eyes drop to the heading on the
        // letter, the chin follows, and he meets her look to amend it.
        float stop=play(715,727,737,754),down=play(744,759,763,784);
        float check=play(740,747,764,776),their=play(769,779,786,813);
        fe.wide+=.263f*stop;
        fe.squint*=1-.82f*play(719,735,753,777);
        fe.arch*=1-.727f*down;
        fe.droop+=.231f*down;
        fe.knit+=.215f*down;
        fe.outer*=1-.33f*their;
        fe.wry+=.103f*their;
        fe.smile*=1-.59f*their;
        turn(f,0,-2.55f*stop+1.72f*beat(783,4.5f),-2.38f*stop-2.9f*their);
        V heading=a.prop[LETTER].model.at({16,232,0});
        fixate(f,a.eyes(JUNE),.937f*play(718,724,812,847));
        aim(FELIX,heading,0,-.164f,down,check,.026f);
    }
    if(id=="13"&&t>185&&t<792){
        // He's been listening all night. He sets the smile aside as
        // “big technology” becomes an argument. Let his eyes tighten
        // before the turn, then reopen on the other side of the blink.
        float insist=play(245,265,283,303),risk=play(278,292,303,313);
        fe.arch*=1-.66f*insist;
        fe.inner*=1-.63f*insist-.24f*risk;
        fe.outer*=1-.52f*insist;
        fe.knit+=.325f*insist+.128f*risk;
        fe.squint+=.324f*insist+.294f*risk;
        fe.droop+=.126f*insist+.133f*risk;
        turn(f,-1.21f*insist,1.76f*beat(268,5)-1.57f*beat(293,6),.94f*risk);
        fixate(f,a.eyes(JUNE),.912f*play(254,262,292,311));
        // “Planes crashed. Bridges fell.” Let the wrist finish each
        // fall before the chin. Pride comes back through the three
        // things engineers did, then drains out on “the problem”.
        float weight=play(213,297,395,494),facts=play(293,330,388,425);
        float fall=beat(348,6)+beat(386,7);
        float learn=play(400,426,470,503);
        float win=play(631,658,678,703),loss=play(695,716,751,790);
        fe.smile*=1-.881f*weight-.93f*loss;
        fe.cheek*=1-.63f*weight-.81f*loss;
        fe.squint*=1-.64f*weight-.74f*loss;
        fe.outer*=1-.45f*facts-.56f*loss;
        fe.inner*=1-.36f*facts;
        fe.knit+=.19f*facts+.133f*learn+.225f*loss;
        fe.droop+=.097f*fall+.164f*loss;
        fe.arch+=.22f*win-.277f*loss;
        fe.wry+=.114f*win;
        fe.frown+=.12f*loss;
        float drive=beat(418,6)+.86f*beat(443,6)+1.22f*beat(474,7);
        float plane=beat(344,6.4f),bridge=beat(383,7.1f);
        Gesture(f,1).shift(Y*(14*beat(335,5)-28*plane+15*beat(373,6)-29*bridge),.65f);
        Gesture(f,0).shift(Y*(27*beat(476,8)-19*beat(488,7)),.49f);
        lean(f,10*learn+4.1f*drive-5*loss,-3.1f*fall-4.9f*loss);
        turn(f,1.44f*learn,2.26f*fall+1.34f*drive-2.52f*win+2.43f*loss,
             -2.03f*facts+1.77f*win);
        fixate(f,a.eyes(JUNE),.89f*play(394,409,491,529)+.8f*play(687,703,746,774));
        float sorry=play(609,653,719,756);
        je.smile*=1-.79f*sorry;
        je.inner+=.12f*sorry;
        je.knit+=.073f*sorry;
        turn(j,0,1.23f*beat(631,8)+2.13f*beat(713,9),-1.57f*sorry);
    }
    if(id=="13"&&t>1130&&t<1275){
        // The confidence starts to sound like a question.
        float plea=play(1146,1177,1225,1265);
        fe.smile*=1-.86f*plea;
        fe.squint*=1-.61f*plea;
        fe.inner+=.23f*plea;
        fe.wide+=.102f*beat(1221,9);
        turn(f,0,-2.63f*beat(1220,9),1.43f*plea);
        fixate(f,a.eyes(JUNE),.9f*play(1183,1206,1248,1274));
    }
    if(id=="15"&&t>139&&t<221){
        // His second gasp interrupts the laugh. Keep a trace of it on
        // one side through “safe”, then let the joke go before “fine”.
        float half=play(141,153,165,190),cover=play(152,163,184,205);
        fe.smile+=.237f*half;
        fe.cheek+=.291f*half;
        fe.squint+=.196f*half+.098f*beat(181,6);
        fe.inner*=1-.38f*half-.126f*cover;
        fe.arch*=1-.53f*cover;
        fe.wry-=.128f*play(147,157,167,182);
        fe.outer*=1-.36f*cover;
        float sober=play(184,202,208,220);
        fe.smile*=1-.74f*sober;
        fe.cheek*=1-.64f*sober;
        fe.knit+=.116f*sober;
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
    if(id=="17"&&t>905&&t<1041){
        // “Silver?” A tired attempt at a joke. The nearer corner of
        // the mouth comes up first. Let it fall away in the blink.
        float offer=play(914,930,945,962),hope=play(924,937,949,961);
        fe.smile+=.195f*offer+.059f*hope;
        fe.cheek+=.172f*offer;
        fe.wry+=.161f*play(914,925,941,958);
        fe.frown*=1-.87f*offer;
        fe.squint+=.172f*offer;
        fe.inner*=1-.44f*offer;
        fe.arch+=.214f*hope;
        turn(f,0,-2.52f*hope,2.37f*offer);
        fixate(f,a.eyes(JUNE),.92f*play(913,925,952,976));
        // She gives him a level look on “everybody”. The sadness
        // leaks through on “last”, just before we see his hand.
        float even=play(951,967,987,1007),last=play(993,1007,1016,1038);
        je.smile*=1-.89f*even;
        je.inner*=1-.59f*even;
        je.droop+=.111f*even;
        je.knit+=.139f*last;
        je.squint+=.093f*last;
        fixate(j,a.eyes(FELIX),.89f*play(955,970,1006,1027));
    }
    if(id=="18"&&t>422&&t<792){
        // She is offering him a precedent. Hold back the smile
        // through “nuclear weapons”. A small admission on “not
        // perfect”, then the first unguarded nod on “good enough”.
        float tryIt=play(424,441,457,490),steady=play(460,500,553,607);
        float honest=play(615,643,661,686),enough=play(660,679,696,739);
        float doubt=beat(645,6)-beat(657,6);
        je.smile*=1-.37f*tryIt-.827f*steady-.94f*honest-.351f*enough;
        je.squint*=1-.64f*steady-.61f*honest;
        je.inner*=1-.39f*steady-.52f*enough;
        je.knit+=.178f*steady+.11f*honest;
        je.arch-=.142f*honest;
        je.wry+=.077f*enough;
        je.cheek+=.093f*enough;
        turn(j,2.72f*doubt,1.44f*beat(517,8)-1.04f*beat(667,7)+2.47f*beat(686,7),
             1.57f*honest-1.64f*enough);
        fixate(j,a.eyes(FELIX),.947f*play(656,669,707,735));
        float listen=play(697,725,747,785);
        je.smile*=1-.53f*listen;
        je.knit+=.076f*listen;
        fe.knit*=1-.52f*enough;
        fe.squint+=.126f*enough;
        turn(f,0,1.33f*beat(698,8),-.87f*enough);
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
