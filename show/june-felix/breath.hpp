#pragma once
#include "performance.hpp"

namespace jf {
// Short performances in the gaps between words. Frame numbers refer to
// the actual takes at 30 fps. A laugh has several expirations on a single
// breath. Separate the quick chin and cheek response from the slower
// return of the shoulders. The hands stay on their marks.
inline void breathe(Take& take,Role who){
    const auto& id=take.id;
    for(auto& a:take.frames){
        auto& p=a.actor[who];
        if(!p.visible)continue;
        auto& e=p.e;
        float t=a.time*30;
        auto pulse=[&](float at,float in,float out){
            return bell((t-at)/(t<at?in:out));
        };
        float rise=0,pitch=0,air=0,chuckle=0,catchUp=0;
        if(id=="01"&&who==FELIX){
            // He demonstrates the reaction he wanted. Let the eyes
            // lead the inhale, then hold the surprise right through
            // the silence before the A of “a fleece vest”.
            float astonished=bump(772,782,797,817,t);
            float draw=bump(775,781,788,799,t);
            if(astonished>0){
                e.blink*=1-astonished;
                e.wide=mix(e.wide,.68f,astonished);
                e.squint*=1-.83f*astonished;
                e.outer=mix(e.outer,.87f,astonished);
                e.inner=mix(e.inner,.76f,astonished);
                e.knit*=1-astonished;
                e.arch=mix(e.arch,-.32f,astonished);
                e.funnel+=.187f*draw;
                e.smile*=1-.51f*draw;
                e.cheek*=1-.36f*draw;
                air+=.286f*draw;
                rise+=6.8f*bump(773,785,791,805,t);
                pitch-=2.72f*pulse(783,5.4f,10.5f);
            }
            // Each attempt to laugh this off is shorter than the last.
            chuckle+=.58f*pulse(1475,2.8f,2.7f)+.99f*pulse(1480,2.3f,3.3f)
                    +.61f*pulse(1486,2.1f,3.8f)+.38f*pulse(1492,2.8f,3.f);
            chuckle+=.47f*pulse(2050,3.3f,3.2f)+.68f*pulse(2057,3.5f,4.5f);
            chuckle+=.68f*pulse(2308,2.7f,3.f)+.63f*pulse(2313,2.3f,3.9f);
            catchUp+=.85f*pulse(2321,4.6f,5.2f);
            // The concession on “Fine” comes after the sigh.
            rise+=3.4f*pulse(2442,7.f,7.f)-4.2f*pulse(2458,8.f,14.f);
            pitch+=1.7f*pulse(2457,8.7f,11.f);
            air+=.062f*pulse(2452,6.9f,5.4f);
            // The triumphant “Ha!” already has a large jaw key.
            // Catch his intake, then give the scoff a much smaller kick.
            catchUp+=.56f*pulse(2696,3.4f,4.2f);
            pitch-=1.73f*pulse(2853,3.5f,6.6f);
            e.wry+=.107f*pulse(2852,2.9f,7.1f);
        }else if(id=="01"&&who==JUNE){
            // Settle under the box. She can manage a laugh about
            // the desk but has to catch her breath before “Nobody”.
            pitch+=1.31f*pulse(178,8.1f,12.f);
            air+=.077f*pulse(173,5.2f,7.8f);
            chuckle+=.41f*pulse(930,2.4f,2.2f)+.77f*pulse(935,2.6f,3.7f);
            catchUp+=.48f*pulse(945,3.4f,5.5f)+.85f*pulse(1320,4.3f,5.3f)
                    +.56f*pulse(1334,3.8f,3.1f)+.53f*pulse(231,4.1f,5.7f)
                    +.76f*pulse(1394,3.4f,4.3f);
        }else if(who==FELIX){
            if(id=="02"){
                // Stifled laugh, then a very different dismissive puff.
                e.squint+=.145f*pulse(116,3,5);
                pitch+=1.04f*pulse(119,4,5)-1.61f*pulse(731,3.3f,6.5f);
                e.wry-=.128f*pulse(730,2.8f,6.1f);
                // Close just before the burst of air at 728. Let
                // one corner go first, then drop the lower lip.
                float lips=bump(721,725,727,730,t);
                e.close=std::max(e.close,lips);
                e.press+=.11f*lips;
                e.pucker+=.165f*pulse(729,3.7f,3.1f);
                e.side-=.162f*pulse(730,2.6f,4.8f);
            }
            if(id=="04")chuckle=.49f*pulse(540,3.2f,4.7f);
            if(id=="05"){
                // A puff through the smile, a catch, and only then
                // the vowel of “It's helping me cope”.
                chuckle=.87f*pulse(920,2.7f,1.98f);
                e.jaw*=1-.49f*pulse(923.64f,1.93f,1.61f);
            }
            if(id=="06")chuckle=.55f*pulse(598,2.8f,2.4f)+.78f*pulse(604,2.5f,4.1f);
            if(id=="07"){
                // His laugh has a short nasal start, a voiced burst
                // and a distinct intake ahead of the M in “Making”.
                chuckle=.37f*pulse(421.4f,2.14f,2.f)+1.04f*pulse(426.2f,1.98f,2.9f);
                catchUp=.72f*pulse(438,3.29f,2.34f);
                e.side+=.104f*pulse(426,3.f,3.2f);
            }
            if(id=="09"){
                // He laughs the first word of “Oh no”. Two bursts of
                // voice, a catch between them, then the tongue rises at N.
                float oh=bump(959,966,974,980,t);
                float nasal=pulse(978,3.34f,3.19f);
                chuckle=.44f*pulse(956,3.6f,3.8f)+.64f*pulse(965,3.4f,2.24f)
                       +.53f*pulse(972,2.39f,2.75f);
                e.pucker+=.175f*oh+.035f*pulse(986,4,5);
                e.funnel+=.091f*oh;
                e.jaw*=1-.352f*pulse(968.4f,1.83f,1.87f)-.571f*nasal;
                e.tongue+=.135f*nasal;
            }
            if(id=="10"){
                // Two small attempts at a laugh across the threshold.
                chuckle=.69f*pulse(500.7f,2.5f,2.27f)+.94f*pulse(506,1.91f,2.16f);
            }
            if(id=="12"){
                // The sigh before the almost whispered “No”.
                air+=.136f*pulse(760.4f,2.7f,4.91f);
                pitch+=1.91f*pulse(764,6.3f,9.6f);
                rise-=4.4f*bump(755,765,771,789,t);
            }
            if(id=="13~ai-checks-ai")chuckle=.55f*pulse(427,3.9f,3.9f);
            if(id=="14"){
                chuckle=.49f*pulse(304,3,4.3f)+.87f*pulse(314,3.1f,4.1f);
                catchUp=.68f*pulse(325,4.f,5.f);
            }
            if(id=="15"){
                // The kettle startles him. Two short gasps interrupt
                // the false start before he gets “safe” out.
                chuckle=.88f*pulse(112,3.1f,3.6f)+.54f*pulse(141,2.8f,3.1f);
                catchUp=.79f*pulse(121,3.7f,5.2f)+.57f*pulse(151,3.7f,4.5f)
                       +.42f*pulse(204,3.2f,3.f);
                // The small laugh just before “So, yes.”
                chuckle+=.68f*pulse(1811,2.1f,3.3f);
                pitch-=1.35f*pulse(1813,3.4f,5.7f);
            }
            // Keep his head on the knuckles throughout the eye rub.
            if(id=="17")air+=.117f*pulse(23.5f,3.4f,4.9f);
        }else{
            if(id=="02")catchUp=.42f*pulse(1449,2.7f,2.2f);
            if(id=="03~look-inside")catchUp=.56f*pulse(264,2.34f,3.4f);
            if(id=="04"){
                rise-=3.49f*pulse(1414,6.f,8.17f);
                pitch+=1.77f*pulse(1413,4.3f,7.2f);
                e.droop+=.1f*pulse(1412,4.86f,6.21f);
            }
            if(id=="05"){
                // A little sound escapes before the punchline.
                chuckle=1.06f*pulse(1902,2.03f,3.95f);
                e.side-=.093f*pulse(1903,3.4f,4.87f);
            }
            if(id=="08")catchUp=.71f*pulse(1301.4f,2.86f,4.12f);
            if(id=="11")rise+=3.88f*pulse(719,6.f,8.39f);
            if(id=="12"){
                catchUp=.62f*pulse(205,3.2f,4.53f)+.53f*pulse(1297,2.8f,3.96f);
            }
            if(id=="16")catchUp=.96f*pulse(1115,5.f,6.4f)+.48f*pulse(1217,3.3f,6.1f);
            if(id=="19"){
                catchUp=.49f*pulse(1510,4.f,4.f)+.64f*pulse(1609.3f,3.93f,5.3f);
                air=.156f*pulse(652.6f,2.65f,4.56f);
                rise-=4.7f*pulse(657,6.8f,8.3f);
                pitch+=1.91f*pulse(657,4.37f,7.9f);
                e.cheek+=.097f*pulse(653,3.29f,5.8f);
                chuckle=.51f*pulse(1530,3.8f,4.4f)+.35f*pulse(1535,2.8f,3.2f);
            }
        }
        if(chuckle>0||catchUp>0){
            // Lead the rebound with one cheek. The eyes narrow with
            // the smile and the chin follows the outgoing air.
            e.squint+=.135f*chuckle*(1-sat(e.squint));
            e.cheek+=.126f*chuckle*(1-sat(e.cheek));
            e.wry+=(who==JUNE?-1.f:1.f)*.063f*chuckle;
            e.inner+=.104f*catchUp*(1-sat(e.inner));
            rise+=4.3f*catchUp-2.5f*chuckle;
            pitch+=1.12f*chuckle-.89f*catchUp;
            air+=.165f*chuckle+.181f*catchUp;
        }
        // Never add a vowel across a consonant. The mouth still goes
        // through the contact checks and final acceleration pass.
        float open=air*e.speech*(1-ss(.12f,.68f,std::max(e.close,e.tuck)));
        e.jaw+=open*(1-sat(e.jaw));
        e.lower+=.37f*open;
        e.lift+=.21f*open;
        if(fabsf(pitch)>.001f)p.bone[HEAD]=p.bone[HEAD].turn(X,deg*pitch);
        if(fabsf(rise)>.001f){
            for(auto j:{CHEST,NECK,HEAD,CLAV_L,CLAV_R,UPPER_L,UPPER_R})p.bone[j].o.y+=rise;
            for(auto j:{ELBOW_L,ELBOW_R})p.bone[j].o.y+=.41f*rise;
        }
    }
}
} // namespace jf
