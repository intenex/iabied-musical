#pragma once
#include "performance.hpp"
#include "camera.hpp"

namespace jf {
inline V horizontal(V v){return unit(v*V{1,0,1});}
inline float eased(float x){x=sat(x);return x*x*x*(10+x*(-15+6*x));}
struct Coverage {
    const Take& take;
    float aspect;
    bool tall;
    explicit Coverage(const Take& t,float ratio):take(t),aspect(ratio),tall(ratio<1){}
    Lens setup(V target,V back,float distance,float width,float aperture,V focus)const{
        Lens c;
        c.width=width;
        c.target=target;c.eye=target+unit(back)*distance;
        c.aperture=aperture;c.focus=dot(c.eye-focus,unit(back));
        return c;
    }
    Lens opening(float time) const{
        float m=ss(.46,4.7,time);
        V center=mix(V{1200,1071,-250},V{450,1055,-121},m);
        return setup(center,unit(V{-.23f,.056f,1}),tall?3620:2250,
                     mix(tall?2090.f:2790.f,tall?2010.f:2270.f,m),5.4,center);
    }
    Lens overture(float t)const{
        auto doc=take.at(0).prop[LETTER].model;
        float glide=eased(ramp(.35f,4.2f,t));
        V center=doc.at({0,mix(tall?173.f:221.f,tall?154.f:129.f,glide),-.6f});
        V view=-doc.z;
        float from=tall?184:203;
        float dist=from*1.16f;
        Lens end=opening(0);
        // Leave one settled exposure before the join. Both sides of the
        // shutter then see the very same lens as frame zero of The Offer.
        float stop=take.frames.back().time-1.f/take.fps;
        if(t>=stop-.0001f)return end;
        float u=sat((t-5.30f)/(stop-5.30f));
        float k=smooth(u),z=ramp(.2f,1,k);
        V toward=unit(mix(view,unit(end.eye-end.target),smooth(ramp(.045,.7,k))));
        Lens c;
        c.width=expf(mix(logf(from),logf(end.width),k));
        c.target=mix(center,end.target,smooth(z));
        c.eye=c.target+toward*expf(mix(logf(dist),logf(len(end.target-end.eye)),k));
        V up=unit(mix(doc.y,Y,smooth(ramp(0,.65,k))));
        auto r=c.frame();
        c.roll=atan2f(-dot(r.x,up),dot(r.y,up));
        // Pass focus from the title to Felix's eyes while the last
        // lines of print dissolve. Pick up June in the widening shot.
        float pull=ss(6.87f,7.47f,t)*ss(9.49f,8.345f,t);
        float eyes=dot(c.eye-take.sec(t).eyes(FELIX),c.frame().z);
        c.focus=mix(len(c.target-c.eye),eyes,pull);
        c.aperture=mix(1.2f,end.aperture,k)+4.13f*pull;
        return c;
    }
    V mean(const Shot& shot,Role id,bool direction=false)const{
        V sum{};float count=0;
        for(int k=0;k<17;k++){
            auto& s=take.sec(mix(shot.start,shot.end,(k+.5f)/17));
            if(!s.actor[id].visible)continue;
            sum+=direction?s.actor[id].bone[HEAD].z:s.mark(id);count++;
        }
        return count?sum/count:V{};
    }
    // Stage a pair on a diagonal, retaining their screen sides. Bisect
    // the rays rather than aiming between the chairs in world space.
    // The near actor needs more image width, particularly on a phone.
    Lens paired(const Action& a,V j,V f,float angle,float rise,float pull,float pace,float balance=0)const{
        auto sh=a.shot;
        float t=ss(sh.start,sh.end,a.time);
        float travel=t-.5f;
        auto line=horizontal(f-j);
        V across=unit(cross(line,Y));
        float theta=(angle+pace*travel)*deg;
        V mid=(j+f)*.5f;
        V back=rot(across,Y,theta);
        float base=tall?1902.f:2330.f;
        float distance=base*pull*(1.f-.14f*sh.push*travel);
        // Stay clear of the bookcase, even with the lens looking
        // almost straight down the table.
        if(back.x<-.76f)distance=std::min(distance,(-1574.f-mid.x)/back.x);
        V eye=mid+back*distance+Y*(rise-61.f*travel);
        V jRay=unit(j-eye),fRay=unit(f-eye);
        V aim=unit(jRay+fRay);
        V right=unit(cross(aim,Y));
        float slope=fabsf(dot(right,jRay))/std::max(.1f,dot(aim,jRay));
        float close=std::min(len(j-eye),len(f-eye));
        float width=2*distance*(slope+(tall?184.f:224.f)/close);
        width=std::max(width,tall?961.f:1600.f);
        width*=(tall?1.021f:1.079f)+.027f*pull-sh.push*travel*.103f;
        float cant=(tall?.184f:.041f)*width;
        if(!tall&&fabsf(j.y-f.y)>246){
            width*=1.091f;
            cant*=.26f;
        }
        V target=eye+aim*distance-Y*cant+right*(width*balance);
        float beyond=ss(-31.f,31.f,angle);
        float focus=mix(.842f,.158f,beyond);
        V plane=mix(j,f,focus);
        return setup(target,eye-target,len(eye-target),width,tall?6.1f:7.4f,plane);
    }
    Lens tablePair(const Action& a,V j,V f)const{
        string book=take.id.substr(0,2);
        auto sh=a.shot;
        float s=sh.start;
        bool opening=s<=.01f;
        // The stronger diagonal on the narrow gate has room for the
        // listener in the foreground. Leave a few of the calmer beats
        // square to the window, including the approach to the last night.
        auto view=[&](float yaw,float pitch,float slide=4.f,float pull=1.f){
            float angle=tall?(yaw>=0?1:-1)*(48.f+fabsf(yaw)*.578f):yaw;
            return paired(a,j,f,angle,pitch,pull,slide);
        };
        if(take.id.size()>2)return view(-26,363,-5);
        if(book=="01")return s<87?view(22,348,-4):view(-34,29,3,.981f);
        if(book=="02"){
            if(opening)return view(-18,191,4);
            if(s<50)return view(-35,46,-5,.971f);
            return view(37,289,6,.953f);
        }
        if(book=="04")return view(-25,482,5,.927f);
        if(book=="07"){
            if(opening)return view(-29,527,6,.923f);
            if(s<39)return view(-24,73,6,.974f);
            return view(34,139,-7,.938f);
        }
        if(book=="09")return view(s>1?15:-19,224,-4,.974f);
        if(book=="10")return view(38,429,-7,.944f);
        if(book=="11"){
            if(opening)return view(-27,202,-4,.965f);
            if(s<25)return view(31,143,4);
            if(s<45)return view(-29,86,-4);
            return view(39,306,5,.92f);
        }
        if(book=="12")return view(-33,19,-5,.942f);
        if(book=="13")return s<23?view(-32,462,-4):s<36?view(25,305,5):
                                    s<60?view(-36,167,-4):view(19,72,10,.933f);
        if(book=="15")return s<40?view(-26,363,7):s<55?view(28,45,-5):view(21,311,4);
        if(book=="16")return view(-31,212,-5);
        if(book=="17")return s<30?view(-34,433,5):view(29,98,-3);
        if(book=="19")return opening?view(-17,68,3):s<13?view(-26,447,-4):view(33,177,8);
        return view(-21,144);
    }
    Lens master(const Action& a)const{
        auto sh=a.shot;
        if(take.id=="01"&&sh.start==0)return opening(a.time);
        float t=smooth(ramp(sh.start,sh.end,a.time));
        V j=mean(sh,JUNE),f=mean(sh,FELIX),mid=(j+f)*.5f;
        if(!tall&&sh.start==0){
            // Carry the lit pendant in a few of the wide compositions.
            // The cold window reflection in the shade moves over the
            // table as we ease forward towards the first line.
            auto breakfast=[&](V eye,V at,float w,float aperture,float slide,float push){
                V camera=eye+V{slide,-24,-push}*(t-.5f);
                V target=at+V{slide*.14f,-17,0}*(t-.5f);
                float gate=w*(1-.046f*(t-.5f));
                return setup(target,camera-target,len(camera-target),gate,aperture,
                             mix(mid,f,.15f)+Z*39);
            };
            if(take.id=="02")
                return breakfast(V{-127,1195,2905},V{2,1069,0},3124,6.42f,43,110);
            if(take.id=="04")
                return breakfast(V{-606,1186,2309},V{77,1104,73},3023,7.28f,134,208);
            if(take.id=="07")
                return breakfast(V{94,1289,2520},V{6,1081,-12},3073,7.1f,-61,143);
            if(take.id=="09")
                return breakfast(V{-316,1423,2481},V{-17,1083,0},3187,6.25f,-148,224);
        }
        bool table=j.x< -400&&j.z> -364&&f.x>375&&f.z> -412&&f.x<1150;
        bool walking=sh.start==0&&(take.id=="04"||take.id=="09"||take.id=="13"||take.id=="15");
        if(table&&!walking&&take.id!="14"&&!(take.id=="19"&&(sh.start>59||sh.start==0))&&
           !(take.id=="09b"&&sh.start<1)&&!(take.id=="07"&&sh.start==0)&&
           !(take.id=="02"&&sh.start==0&&!tall))
            return tablePair(a,j,f);
        float d=len(f-j);
        V line=horizontal(f-j);
        V back=unit(cross(line,Y));
        if(back.z<0)back=-back;
        if(fabsf(back.x)>.8f&&back.x<0&&mid.x<0)back=-back;
        V center=mid;
        center.y-=146;
        float width=std::max(1750.f,d+830);
        if(sh.kind==ESTABLISH)width+=390;
        if(sh.kind==TWO)width*=.95f;
        float distance=std::clamp(width*1.17f,1540.f,3450.f);
        auto place=[&](V point,V towardCamera,float lensDistance,float screenWidth){
            center=point;back=unit(towardCamera);distance=lensDistance;width=screenWidth;
        };
        string book=take.id.substr(0,2);
        if(tall){
            // In the long crossings the wide camera can take in the
            // whole floor. Shoot down the aisle for the vertical frame.
            // A near shoulder carries one side of the frame and the
            // speaking face remains sharp at the opposite end.
            auto aisle=[&](V camera,V left,V right,float extra,V plane,float below=.168f){
                V a=unit(left-camera),b=unit(right-camera);
                V forward=unit(a+b);
                V horizontal=unit(cross(forward,Y));
                float spread=fabsf(dot(horizontal,a))/dot(forward,a);
                float fov=2*(spread+extra/fminf(len(left-camera),len(right-camera)));
                V target=camera+(forward-Y*below*fov)*1800.f;
                return setup(target,camera-target,len(camera-target),1800*fov,4.4f,plane);
            };
            if(book=="05"&&f.z< -900)
                return aisle(V{-1202+137*t,1397-55*t,1148-86*t},j,f,202,f);
            if(book=="03"&&f.z< -790&&sh.start>1)
                return aisle(V{-1160-72*t,1253+42*t,1093-80*t},j,f,187,f);
            if(book=="13"&&sh.start==0)
                return aisle(V{1781-106*t,1632,1397-86*t},V{-1767,1304,223},f,348,f,.102f);
            if(book=="18")
                return aisle(V{279+125*t,1321+50*t,863-92*t},j,f,208,f,.088f);
            if(book=="07"&&sh.start==0)return tablePair(a,j,f);
            if(book=="14"&&sh.start>14&&sh.start<15)
                return aisle(V{1391+121*t,1329+81*t,1109-126*t},V{-636-441*ss(14.65f,16.85f,a.time),1154,-149},f,253,j);
        }
        if((book=="03"||book=="08")&&f.z< -790)
            place(V{30,1066,-536},V{.473f,.013f,1},2670,2910);
        if(book=="08"&&sh.start>=12&&sh.start<17)
            place(V{32,1066,-536},V{.39f,.08f,1},2670,3050);
        if((book=="04"||book=="09")&&sh.start==0&&take.id.size()==2)
            place(V{114,1058,-114},Z,2690,2820);
        if(book=="06"&&sh.start==0)
            place(V{-625,1279,-1568},V{.23f,0,1},2120,2210);
        if(book=="13"&&sh.start==0)
            place(V{-481,1056,-37},Z,3050,tall?3680:3430);
        if(take.id=="10"&&sh.start<33){
            bool start=sh.start==0;
            float drift=ss(31.17f,33.21f,a.time);
            place(V{2251,1214+24*drift,-442+71*drift},V{-1,.019f,.048f},1960,start?2040:2020);
            mid=mix(f,mean(sh,OKAFOR),sh.start>30?.16f:.63f);
        }
        if(take.id=="10"&&sh.start>40&&sh.start<47)
            place(V{-89,1075,0},Z,3720,tall?4720:4360);
        if(take.id=="14"&&sh.start==0)
            place(V{964,1141,-785},V{-1,.107f,.214f},2430,2780);
        if(take.id=="14"&&sh.start>14&&sh.start<15)
            place(V{-110,1028,-71},V{.17f,.06f,1},2655,2775);
        if(take.id=="16"&&sh.start==0)
            place(V{13,1042,-76},V{.183f,.094f,1},2449,2554);
        if(book=="18")
            place(V{-884,1054,-820},V{1,.047f,.135f},2530,sh.start==0?3160:2860);
        if(take.id=="19"&&sh.start>59)
            place(V{-618,956,-174},V{.21f,.08f,1},3285,3640);
        if(take.id=="01"&&sh.start>29&&sh.start<30){
            center.y+=59;
            width*=1.018f;
        }
        if((book=="08"&&sh.start>41)||(book=="05"&&sh.start>63)){
            center.y+=69;
            width*=1.052f;
        }
        width*=1-sh.push*.115f*t;
        Lens lens=setup(center,back+Y*.096f,distance,tall?width*.904f:width,take.id=="10"&&sh.start<33?5.31f:8.6f,mid);
        // The hall wall begins at x=2240 and the coats hang in front of it. The eye goes where the
        // two of them put it, and stays far enough into the room to keep the coats off his face.
        if(book=="05"&&!tall)lens.eye.x=fminf(lens.eye.x,1990);
        return lens;
    }
    // Additional cuts are part of the edit. The exposure, light rig
    // and framing report should see the same side of each new cut.
    Shot shot(const Action& a)const{
        auto sh=a.shot;
        if(take.id=="01"&&sh.start>9.2f&&sh.start<9.3f){
            // Read the printed face from his side on "Galvanic is
            // pleased to offer you". Back on Felix for the job title.
            if(a.time<11.276f)return {INSERT,sh.start,11.276f,-1,-1,LETTER,.12f};
            bool reads=a.time<14.069f;
            sh.start=reads?11.276f:14.069f;
            sh.end=reads?14.069f:sh.end;
            sh.kind=reads?SINGLE:CLOSE;
        }
        if(take.id=="01"&&sh.start>24&&sh.start<30){
            // The punch line lands on June's own vest. Stay with the hand
            // until the fleece yields, then cut back to the two of them.
            if(a.time<27.989f)sh.end=27.989f;
            else if(a.time<29.533f)sh={INSERT,27.989f,29.533f,-1,-1,BOX,.26f};
            else sh.start=29.533f;
        }
        if(take.id=="16"&&sh.start>31.9f&&sh.start<32.1f){
            if(a.time<35.794f)sh.end=35.794f;
            else if(a.time<37.536f)sh={CLOSE,35.794f,37.536f,FELIX,JUNE,-1,.39f};
            else sh.start=37.536f;
        }
        if(tall&&take.id=="10"&&sh.start>40&&sh.start<47&&sh.kind<=TWO){
            sh.lead=sh.start>45?FELIX:JUNE;sh.other=1-sh.lead;
            sh.kind=SINGLE;
        }
        return sh;
    }
    Lens cover(const Action& a)const{
        auto sh=shot(a);
        if(tall&&take.id=="10"&&sh.start>40&&sh.start<47&&sh.kind==SINGLE&&a.shot.kind<=TWO){
            // Follow each speaker on the move. The switch is still the
            // centre cut. Keep one side of the axis throughout the walk.
            Role role=Role(sh.lead);
            V point{};
            for(int i=-10;i<=14;i++)point+=take.sec(a.time+i/30.f).mark(role)/25.f;
            float u=ss(sh.start,sh.end,a.time);
            bool him=role==FELIX;
            float yaw=him?-.681f-.24f*u:mix(.756f,-.458f,ss(42.12f,43.36f,a.time));
            V back=rot(Z,Y,yaw);
            V right=cross(Y,back);
            V at=point+right*(him?-91:118-197*u)-Y*(236-54*u);
            V eye=at+back*(1460-231*u)+Y*(211-171*u);
            if(!him){
                // Rise over the crock when she reaches the sideboard.
                eye.y+=ss(42.89f,43.803f,a.time)*352;
                float d=eye.x+1784;
                eye.x=-1784+.5f*(d+sqrtf(d*d+6201));
            }
            return setup(at,eye-at,len(eye-at),him?878-123*u:977-112*u,6.9f,a.mark(role)+back*74);
        }
        if(take.id=="00")return overture(a.time);
        if(take.id=="01"&&sh.start>0&&sh.start<3){
            if(sh.start<1){
                float u=ss(.46f,2.6f,a.time);
                V point=V{688,1056,43}+V{-38,-31,18}*u;
                // Travel with June a little longer. Her shoulder still
                // wipes the cut, after Felix opens on “down”.
                V eye=V{56,1192,-974}+V{-358,-4,243}*u;
                return setup(point,eye-point,len(eye-point),tall?513+55*u:930+159*u,7.2f,a.eyes(FELIX)+unit(eye-point)*25);
            }
            float u=ss(2.378f,5.34f,a.time);
            V at={341+27*u,1101-53*u,-261+63*u};
            return setup(at,V{-.094f+.17f*u,.068f-.049f*u,1},2182-240*u,
                         tall?1628-158*u:2161-212*u,6.4f,mix(a.mark(FELIX),a.mark(JUNE),.325f));
        }
        if(take.id=="07"&&sh.start>0&&sh.start<2){
            float lift=bump(5.76f,8.166f,8.994f,10.83f,a.time);
            V at=V{638,1001,46}+V{-43,-55,6}*lift;
            V back=V{-.876f,.097f,.47f+.093f*lift};
            return setup(at,back,1344+92*lift,tall?548+193*lift:1116+109*lift,7.39f,a.eyes(FELIX));
        }
        if(take.id=="08"&&sh.start>28.8f&&sh.start<29){
            float t=ss(28.83f,31.683f,a.time);
            V at=mix(V{-1849,1387,-1625},V{-2000,1454,-1851},t);
            V eye=mix(V{561,1526,-730},V{-541,1521,-862},t);
            eye.z-=436*sinf(pi*t);
            float rack=ss(28.984f,29.837f,a.time);
            V plane=mix(a.mark(FELIX),V{-2040,1325,-1962},rack);
            return setup(at,eye-at,len(eye-at),tall?1320-589*t:2205-812*t,12,plane);
        }
        if(take.id=="03"&&sh.start>22.57f&&sh.start<22.59f){
            // Pull back from the bite as Felix takes two steps toward
            // the table. The dolly anticipates him by two frames.
            float t=ss(23.29f,25.41f,a.time);
            V mark{};
            for(int i=-7;i<=11;i++)mark+=take.sec(a.time+i/30.f).mark(FELIX)/19;
            float curve=ss(23.116f,25.25f,a.time);
            V back=unit(V{-1.87f+1.385f*curve,.146f+.092f*t,1});
            // Leave room on the side of the frame occupied by his
            // hand, then lead his glance across the table to June.
            float lead=ss(23.953f,25.305f,a.time);
            V target=mark-Y*(tall?74+55*t:34+58*t)+unit(cross(Y,back))*(44-119*lead);
            return setup(target,back,1079+386*t,tall?465+187*t:811+411*t,6.8f,a.eyes(FELIX)+back*22);
        }
        if(take.id=="06"&&a.time>=36.71f){
            if(sh.kind==CLOSE){
                float q=ss(36.71f,38.437f,a.time);
                V target=V{-1128,1376,-1901}+V{16,-5,-81}*q;
                V eye=V{-583,1422,-2239}+V{-114,-6,-12}*q;
                if(tall)target+=unit(cross(Y,eye-target))*(-47+61*ss(36.736f,37.26f,a.time));
                return setup(target,eye-target,len(eye-target),tall?465-32*q:839-112*q,6.75f,a.eyes(JUNE));
            }
            float u=ss(38.437f,40.63f,a.time);
            float rack=ss(38.841f,40.179f,a.time);
            V eye=mix(V{-727,1427,-85},V{-671,1512,-952},u);
            V d=unit(V{-.047f-.028f*u+(tall?.075f*(1-u):0),-.006f+.073f*u,-1});
            float depth=mix(1880.f,25100.f,rack);
            V target=eye+d*1460;
            return setup(target,-d,1460,(tall?964-458*u:1310-399*u),10+4*rack,eye+d*depth);
        }
        if(sh.lead==ADA){
            // Dolly beside June's chair. Stay on the window side of her
            // shoulder as she turns, keeping Ada's second look in view.
            float approach=eased((a.time-58.926f)/1.317f);
            float move=ss(58.94f,61.294f,a.time);
            V center=mix(V{-2253,862,-732},V{-1998,874,-748},approach);
            V eye=mix(V{-919,998,-394},V{-1006,925,-327},move);
            if(tall)center.y-=29+22*move;
            return setup(center,eye-center,len(eye-center),tall?588-119*move:1112-273*move,
                         7.62f,mix(a.mark(ADA),a.eyes(ADA),.93f));
        }
        if(sh.kind==INSERT){
            if(sh.item==BOX){
                float fall=ss(28.032f,28.698f,a.time);
                float move=ss(28.42f,29.514f,a.time);
                V spot=mix(V{-29,1001,-293},V{-113,824,-216},fall)+V{-57,71,-10}*move;
                V back={-.596f+.262f*move,.588f+.102f*move,1};
                V focus=a.prop[BOX].model.at({78,253,-22});
                return setup(spot,back,809-82*move,tall?472-130*move:862-361*move,6.7f,focus);
            }
            if(sh.item==LETTER){
                if(take.id=="01"){
                    // The lens sits on the reader's side of the sheet,
                    // just in front of his cheek. Let the paper move in
                    // frame as his eye travels down to the first line.
                    float u=ss(9.181f,11.493f,a.time);
                    Frame page=take.sec(10.089f).prop[LETTER].model;
                    Frame actual=a.prop[LETTER].model;
                    V aim={-3+5*u,tall?155-4*u:178-11*u,0};
                    V spot=mix(page.at(aim),actual.at(aim),.26f+.72f*ss(9.77f,9.22f,a.time));
                    V back=page.dir({.115f-.054f*u,.116f-.061f*u,1});
                    V focus=a.prop[LETTER].model.at({-1,193-28*u,0});
                    return setup(spot,back,211-5*u,tall?306-18*u:534-44*u,1.83f,focus);
                }
                bool down=take.id=="19";
                float u=down?ss(36.236f,36.911f,a.time):ss(35.17f,34.455f,a.time);
                V spot=mix(V{351,890,26},V{286,661,-19},u);
                V back=mix(V{.39f,.617f,1},V{.33f,1.251f,.908f},u);
                V focus=a.prop[LETTER].model.at({0,136,0});
                if(down){
                    // Both lenses watch from the same point so the
                    // print disappears on the same frame. Pan the
                    // narrow gate to catch the far corner as it lands.
                    spot.y+=43*(1-u);
                    if(tall){
                        V eye=spot+unit(back)*788;
                        spot+=V{-44,0,4}*ss(36.342f,36.602f,a.time);
                        return setup(spot,eye-spot,len(eye-spot),432,4.45f,focus);
                    }
                }
                return setup(spot,back,788,tall?432:789-158*u,4.45f,focus);
            }
            if(sh.item==SPOON){
                float lift=ss(28.542f,29.043f,a.time);
                V p=mix(V{-323,656,344},V{-474,926,265},lift);
                V back={.378f,.682f-.48f*lift,1};
                return setup(p,back,522,tall?276+17*lift:521+51*lift,3.5f,a.prop[SPOON].model.at({0,22,-17}));
            }
            if(sh.item==PHONE){
                Frame cell=a.prop[PHONE].model;
                float r=ss(sh.start,sh.end,a.time);
                if(take.id=="12"){
                    V p=mix(V{396,768,18},V{453,638,-210},ss(.584f,1.238f,a.time));
                    return setup(p+Y*(29-6*r),V{-.437f,.465f,1},701,tall?394:629,6.4f,cell.o);
                }
                V focus=cell.at({0,9.1f,0});
                bool night=take.id=="11";
                V spot=focus+cell.z*((night?9:11)-12*r)+cell.x*(-8+5*r);
                V back=unit(cell.dir({.27f-.068f*r,1,-.31f+.083f*r}));
                auto lens=setup(spot,back,138-14*r,tall?118-24*r:267-67*r,1.81f,focus);
                Frame camera=lens.frame();
                lens.roll=atan2f(-dot(camera.x,cell.z),dot(camera.y,cell.z))-.072f+.065f*r;
                return lens;
            }
            if(sh.item==MUG2){
                V cup=a.prop[MUG2].model.at({0,86,0});
                float lift=ss(1.296f,1.93f,a.time);
                V path=mix(V{58,124,-37},V{96,139,-49},lift);
                V dir={-.447f,.374f,1};
                V focus=cup+V{14,26+79*lift,-10};
                return setup(cup+path,dir,919,tall?378:956,5.79f,focus);
            }
            if(sh.item==KETTLE){
                float shriek=take.id=="15"?1:0;
                float action=ss(2.447f,3.17f,a.time)*shriek;
                float push=ss(sh.start,sh.end,a.time);
                V spot=mix(V{1218,1131,-1856},V{1432,1148,-1844},action);
                spot.y+=shriek*(24+36*bell((a.time-2.71f)/.24f));
                V focus=a.prop[KETTLE].model.at({-37,151,15});
                V back=unit(V{-.346f-.219f*shriek-.412f*action,.233f,.982f-.45f*action});
                float w=mix(758.f,988.f,shriek)-17*push;
                return setup(spot,back,846-197*shriek-58*action,tall?w*.549f:w,5.92f,focus);
            }
            if(sh.item==TUMBLER){
                auto p=a.prop[TUMBLER].model;
                float push=ss(sh.start,sh.end,a.time);
                bool returning=take.id=="13";
                V spot=p.at({mix(8.f,-3.f,push),58+3*push,0});
                V view=returning?V{-.661f,.392f,.793f}:V{-.196f-.094f*push,.241f-.148f*push,1};
                return setup(spot,view,566-52*push,tall?165-24*push:341-61*push,3.37f,spot+unit(view)*15);
            }
            V paper={1900,1120,-1608};
            float push=ss(sh.start,sh.end,a.time);
            return setup(paper+Y*(11-21*push),V{-.235f+.094f*push,.09f,1},849-77*push,
                         tall?342-31*push:662-81*push,4,paper);
        }
        if((take.id=="10"&&sh.start>44.f&&sh.start<44.5f)||
           (take.id=="13"&&sh.start>3.38f&&sh.start<3.73f)){
            float u=a.time-(take.id=="10"?44.75f:4.12f);
            float reach=ss(-.7f,-.096f,u)*ss(.71f,.237f,u);
            // Under the cabinet, at the height of the shoulder and an arm's length further back than the switch:
            // the eye and the fingertip are both in view, and no wide angle pulls the face. Leave room for the
            // half turn back to Felix.
            V point={tall?-1846.f:-1824.f,1323,-78};
            V eye=tall?V{-1880,1330,640}:V{-1840,1390,820};
            if(tall){
                point.y-=62;
                point.x+=(take.id=="10"?176.f:255.f)*ss(.132f,.592f,u);
            }
            V target=mix(a.mark(JUNE)+V{0,5,45},V{-2069,1110,-119},reach*.93f);
            return setup(point,eye-point,len(eye-point),tall?728:1188,3.67f,target);
        }
        if(take.id=="13"&&sh.start>4.6f&&sh.start<5.f){
            // Follow her away from the light switch. Let the handheld
            // gesture play in silhouette with the city behind her.
            V point{};
            for(int i=-12;i<=12;i++)point+=take.sec(a.time+i/30.f).mark(JUNE)/25.f;
            point+=V{76,-68,-64};
            V back=unit(V{.793f,.076f,.69f});
            return setup(point,back,1430,tall?722:1346,8.3f,a.mark(JUNE)+back*76);
        }
        if(take.id=="17"&&sh.start<.01f){
            V point=V{655,982,18}+V{14,8,6}*ss(.41f,2.177f,a.time);
            V back=unit(V{-.957f,.064f,.318f});
            return setup(point,back,1443,tall?542:1027-81*ss(.47f,2.13f,a.time),7.f,a.mark(FELIX)+back*88);
        }
        if(take.id=="17"&&fabsf(sh.start-35.218f)<.02f){
            float turn=ss(35.218f,37.64f,a.time);
            V point=V{600,938,73}+V{28,56,14}*turn;
            V back=unit(V{-.616f-.159f*turn,.248f,.793f});
            return setup(point,back,1490,tall?622-121*turn:1218-178*turn,6.f,a.mark(FELIX)+back*66);
        }
        if(take.id=="09"&&fabsf(sh.start-28.916f)<.03f){
            float move=ss(28.972f,29.57f,a.time);
            V point=mix(V{-483,884,121},V{-575,986,102},move);
            V back=mix(V{.636f,.114f,.71f},V{.961f,.01f,.363f},move);
            return setup(point,back,1200-255*move,tall?651-186*move:1381-398*move,6.4f,a.mark(JUNE)+unit(back)*91);
        }
        if(take.id=="09b"&&sh.lead==FELIX){
            float turn=ss(2.532f,3.331f,a.time);
            V point=V{722,1039,72}+V{109,4,43}*turn;
            return setup(point,V{.32f,.048f,.962f},1171,tall?443:814-42*turn,7.5f,a.mark(FELIX)+Z*63);
        }
        if(take.id=="05"&&fabsf(sh.start-39.27f)<.02f){
            float move=ss(40.085f,41.519f,a.time);
            V point=V{1611,1346,-1294}+V{-215,4,32}*move;
            V back=unit(V{-.084f-.35f*move,.073f,1});
            return setup(point,back,1318,tall?754-193*move:1278-228*move,6.3f,a.mark(FELIX)+back*96);
        }
        if(take.id=="05"&&(sh.start==0||fabsf(sh.start-22.936f)<.008f)){
            float r=ss(sh.start,sh.end,a.time);
            V point=V{1413,1362,-1287}+V{-21,11,8}*r;
            V back=unit(V{-.513f-.142f*r,.113f,.858f});
            return setup(point,back,1187,tall?515-28*r:1041-62*r,6.4f,a.mark(FELIX)+back*87);
        }
        if(sh.kind<=TWO||sh.lead<0)return master(a);
        Role r=Role(sh.lead);
        Role other=sh.other>=0?Role(sh.other):r==JUNE?FELIX:JUNE;
        V m=mean(sh,r),face=horizontal(mean(sh,r,true)),listener=mean(sh,other);
        float t=smooth(ramp(sh.start,sh.end,a.time));
        V between=horizontal(listener-m);
        float s=face.x>=0?1:-1;
        bool over=sh.kind==OVER&&a.actor[other].visible&&len(m-listener)>640&&len(m-listener)<2110&&dot(between,face)>.64;
        bool close=sh.kind==CLOSE;
        float w=close?904:over?1260:1150;
        w*=1-(t-.24f)*sh.push*.115f;
        float lead=over?.134f:close?.086f:.109f;
        float D=w*(close?1.52f:1.26f);
        float down=close?-13:over?-89:-72;
        float height=close?54:95;
        V direction=rot(face,Y,-s*(close?.45f:.64f));
        if(over){
            float gap=len((listener-m)*V{1,0,1});
            D=gap+630;
            // How far the listener's head stands off the axis at its own depth: .5 is the edge of
            // the frame. A little beyond it leaves an ear and a shoulder, not a wall of hair.
            // Somebody on their feet beside a chair shows a whole flank there: further out still.
            // LISTENER is the most of the frame's width the back of their head may take.
            constexpr float LISTENER=.2f;
            const float head=(other==JUNE?150.f:124.f)*D/(630.f*w);
            const float SHOULDER=std::max(.545f,tall?0.f:.5f+head-LISTENER)+.17f*ss(200,380,listener.y-m.y);
            float shift=(lead+SHOULDER*630.f/D)*w;
            direction=rot(between,Y,-s*asinf(sat(shift/gap)));
            height=std::clamp((listener.y-m.y)*.78f+124,-186.f,280.f);
        }
        string book=take.id.substr(0,2);
        if((book=="03"||book=="08")&&r==JUNE&&over&&listener.z<-900){
            direction=unit(V{.84f,0,-.535f});D=1450;w=1050;lead=.094f;
        }
        if(take.id=="05"&&sh.start>55&&r==JUNE){
            direction=unit(V{.991f,0,-.098f});D=921;w=1092;lead=.088f;height=207;down=-52;
        }
        if(take.id=="10"&&sh.start<33){
            if(r==OKAFOR){
                direction=unit(V{-.973f,0,.258f});D=1430;
                s=-1;
            }else{
                direction=unit(V{.82f,0,-.57f});D=727;
                s=1;
            }
            lead=.084f;w=over?1166:1030;down=-48;height=82;
        }
        if(take.id=="14"&&sh.start<12.78f&&r==FELIX){
            direction=unit(V{-.43f,0,-1});D=1390;w=sh.start<8?1110:996;
            s=-1;lead=.101f;down=-72;height=178;
        }
        if(take.id=="14"&&sh.start>12.78f&&sh.start<14.66f){
            float move=ss(13.11f,14.57f,a.time);
            V point=mix(V{1201,1222,-1431},V{0,1192,-555},move);
            V eye=mix(V{-682,1488,40},V{-1354,1456,1008},move);
            return setup(point,eye-point,len(eye-point),tall?1320:1922,6,point);
        }
        if(take.id=="15"&&sh.start>3&&sh.start<4){
            float move=ss(10.98f,11.64f,a.time);
            auto lens=setup(mix(V{1191,1281,-1196},V{930,1160,-429},move),V{-.81f,.14f,.642f},1640,
                            (tall?810.f:1410.f)+194*move,8,m);
            if(tall){
                V side=lens.frame().x;
                lens.target-=side*(123*ss(11.33f,10.23f,a.time))+Y*92;
                lens.focus=dot(lens.eye-m,lens.frame().z);
            }
            return lens;
        }
        if(book=="18"&&r==JUNE){
            direction=unit(V{over?.235f:.47f,0,-1});D=over?1660:1410;
            s=-1;w=over?1170:close?892:1082;lead=.091f;height=over?229:147;
        }
        if(take.id=="01"&&fabsf(sh.start-11.276f)<.01f){
            w=1286-45*t;down=-89;D=1457;height=-173;lead=.099f;
            direction=unit(V{.213f-.079f*t,0,1});
        }
        if(take.id=="01"&&fabsf(sh.start-14.069f)<.01f){
            w=1004-65*t;down=-39;D=1356;height=154;
            direction=unit(V{-.962f,0,.268f});
        }
        if(take.id=="01"&&sh.start>89.3f&&sh.start<89.36f){
            // Come just inside the shoulder to catch the release. Let his
            // palm into the widening frame while he holds the floor.
            direction=rot(direction,Y,.116f+.021f*t);
            w=1056+151*t;down=-47-46*t;lead=.082f+.026f*t;
            height=-4+43*t;D-=261-117*t;
        }
        if(take.id=="14"&&fabsf(sh.start-33.01f)<.05f)
            {direction=unit(V{-1,0,.067f});D=1142;w=1090-65*t;lead=.05f;}
        if(take.id=="17"&&fabsf(sh.start-34.08f)<.05f)
            direction=rot(direction,Y,-.095f);
        if(take.id=="08"&&sh.start>1.6f&&sh.start<1.8f){
            float show=bump(2.21f,2.81f,3.37f,4.34f,a.time);
            w+=336*show;down-=74*show;D+=188*show;
        }
        V right=cross(Y,direction);
        if(tall){w=close?438:over?646:523;down=close?-87:-138;lead*=.66f;}
        if(take.id=="08"&&tall&&sh.start>1.6f&&sh.start<1.8f)
            w+=423*bump(2.19f,2.845f,3.37f,4.37f,a.time);
        // Keep the warning finger in the cut. The reverse on “Ada”
        // needs a little more profile or the finger covers his lips.
        if(take.id=="08"&&r==FELIX&&fabsf(sh.start-18.1f)<.05f){
            w=tall?612:1218-44*t;
            down=-143;
            lead=tall?.108f:.088f;
        }
        if(take.id=="16"&&r==FELIX&&fabsf(sh.start-29.4f)<.05f){
            direction=rot(direction,Y,.56f);
            right=cross(Y,direction);
            down=tall?-112:-81;
            height=233;
            lead=tall?.092f:.1f;
        }
        if(take.id=="01"&&fabsf(sh.start-11.276f)<.01f&&tall){
            w=642-46*t;down=-159;lead=.136f;height=132;D=1465;
            direction=unit(V{-.047f+.015f*t,0,1});right=cross(Y,direction);
        }
        if(take.id=="16"&&sh.start>31.93f&&sh.start<36.f){
            bool her=sh.lead==JUNE;
            float push=her?ss(32.266f,35.727f,a.time):ss(35.79f,37.56f,a.time);
            w=tall?(her?454-77*push:418-21*push):(her?881-157*push:757-32*push);
            D=her?1347-191*push:1206-49*push;
            direction=unit(her?V{1,.0f,.549f-.153f*push}:V{-1,0,.463f});
            right=cross(Y,direction);
            down=tall?-63+18*push:her?7+17*push:6;
            height=her?42-25*push:57;
        }
        if(tall&&take.id=="01"&&sh.start>89.3f&&sh.start<89.36f){
            float reach=bump(90.23f,90.91f,91.49f,92.36f,a.time);
            lead=.052f+.076f*reach;w=605+95*reach;down=-112-36*reach;
        }
        // Frame the small show of hands on “I'll go first” from the
        // cut. Leave space for the thumb to pass beside his cheek
        // in both directions, especially in the portrait close-up.
        if(take.id=="19"&&r==FELIX&&fabsf(sh.start-47.28f)<.05f){
            direction=rot(direction,Y,-.249f);
            right=cross(Y,direction);
            lead=tall?-.08f:.029f;
            if(tall)w=591;
        }
        V center=m+Y*down+right*(s*lead*w);
        if(tall&&take.id=="08"&&sh.start>1.6f&&sh.start<1.8f)
            center+=right*(91*bump(2.23f,2.76f,3.34f,4.32f,a.time));
        // Hold June's reaction beside the shoulder through the cut.
        if(take.id=="03"&&r==JUNE&&fabsf(sh.start-52.22f)<.04f)
            direction=rot(direction,Y,-.087f);
        V focus=m+face*92;
        return setup(center,direction+Y*(height/D),D,w,over?12:close?9.1f:10,focus);
    }
    Light lights(const Action& a,Lens lens)const{
        Light l;
        float dawn=ss(4.86f,6.64f,a.clock);
        float sun=ss(6.12f,6.6f,a.clock);
        float lamp=a.lamp*(1-sun);
        auto frame=lens.frame();
        l.center=lens.target;
        l.span=std::clamp(lens.width*.82f,580.f,2650.f);
        auto sh=shot(a);
        float sign=sh.lead==FELIX||sh.lead==OKAFOR?-1:1;
        bool group=sh.kind<=TWO;
        // Keep a warm pool on the table. Re-key from the practical side
        // of each reverse, with a much cooler bounce from the city. At 3 AM
        // the display itself lights the actors in the fragment shader.
        // Let the practical bounce off the pale wall on a close
        // reverse. June is closer to it and sees the centre of the
        // pool lower down. Keep the high source for shared frames.
        bool june=sh.lead==JUNE;
        float soft=(!group&&(june||sh.lead==FELIX))?lamp:0.f;
        V bounce={sign*1.084f,june?.386f:.558f,june?.591f:.614f};
        V key=group?V{.14f,.99f,.61f}:frame.dir(mix(V{sign*.93f,.84f,.66f},bounce,soft));
        V morning=group?V{-.54f,.52f,-.82f}:frame.dir(V{-sign*.94f,.36f,.48f});
        if(sh.lead==ADA)morning=frame.dir(V{.73f,.53f,.92f});
        l.key=unit(mix(unit(key),unit(morning),sun));
        l.rim=group?V{-.56f,.59f,-1}:frame.dir(V{-sign*.93f,.44f,-.54f});
        l.rim=unit(mix(unit(l.rim),unit(V{-.56f,.35f,-1}),sun));
        l.keyRGB=mix(V{.324f,.443f,.731f},V{1.99f,1.53f,1.21f},lamp);
        l.keyRGB=mix(l.keyRGB,V{1.921f,1.395f,.883f},sun);
        l.skyRGB=mix(V{.107f,.153f,.289f},V{.259f,.259f,.326f},lamp)
                 +dawn*V{.179f,.209f,.245f}+sun*V{.128f,.082f,.02f};
        l.rimRGB=mix(V{.329f,.649f,1.52f},V{.67f,.82f,1.167f},dawn)
                  +sun*V{2.021f,1.264f,.497f};
        float moon=(1-lamp)*(1-sun);
        l.rimRGB*=1+.173f*moon;
        l.rimRGB=mix(l.rimRGB,l.rimRGB*V{.978f,.874f,.737f},soft);
        l.skyRGB+=soft*(june?V{.095f,.081f,.053f}:V{.078f,.065f,.027f});
        l.keyRGB+=soft*(june?V{.137f,.023f,-.08f}:V{.073f,.055f,-.01f});
        // A kitchen bounces: the side of a face away from the lamp stays open, near the skin's own colour.
        constexpr float fill=.5f;
        l.keyRGB*=1-.15f*fill*lamp;
        l.skyRGB+=fill*lamp*(group?V{.06f,.055f,.055f}:V{.15f,.14f,.135f});
        // At the window at dawn he stands against a bright sky: the room gives his face more back.
        if(!group&&sh.lead==FELIX&&a.mark(FELIX).z<-900)l.skyRGB+=fill*dawn*(1-sun)*V{.21f,.185f,.16f};
        l.exposure=(.545f+.194f*moon-.023f*sun)*(1-a.blackout)*(1-.062f*soft);
        // The first clear patch of sky reaches the table. Hold the
        // ambient sky and practicals steady as the shadow clears.
        l.dawn=dawn;l.lamp=lamp;l.sun=sun;
        if(take.id=="19"&&a.time<1.661f){
            float gap=.127f+.873f*ss(-.171f,1.661f,a.time);
            l.sun*=gap;
            l.keyRGB*=.751f+.249f*gap;
            l.rimRGB*=.621f+.379f*gap;
        }
        l.floor.openings=Q{a.window,a.door,a.freezer,a.clock};
        for(int i=0;i<4;i++)if(a.actor[i].visible){
            auto b=a.actor[i].bone;
            l.floor.hip[i]=four(b[HIPS].o,1);
            for(int k=0;k<2;k++){
                Frame foot=b[k?FOOT_R:FOOT_L];
                float height=(i==ADA?56.f:i==JUNE?78.f:82.f);
                V center=foot.at({0,-height,height*.39f});
                l.floor.shoe[i*2+k]=four(center,atan2f(foot.z.x,foot.z.z));
            }
        }
        for(int i=0;i<2;i++)l.floor.chair[i]=four(a.chair[i],1);
        int j=0;
        for(auto [item,radius]:{std::pair{BOX,178},std::pair{CARTON,51},std::pair{KETTLE,95},
                           std::pair{MUG,44},std::pair{MUG2,44},std::pair{PLATE,94}}){
            if(a.prop[item].visible)l.floor.object[j]=four(a.prop[item].model.o,radius);
            ++j;
        }
        if(take.id=="00"){
            l.exposure*=ss(0,.67,a.time);
            l.key=unit(mix(frame.dir({.17f,.45f,1}),unit(l.key),ss(6.8,9.8,a.time)));
            l.span=mix(330.f,l.span,ss(6,9.8,a.time));
        }
        auto& drop=a.prop[TUMBLER];
        if(drop.visible){
            l.cup=four(drop.model.o,38.5f);
            l.liquid=four(a.slosh,a.ice);
        }
        if(a.prop[PHONE].visible&&a.phone>0){
            auto phone=a.prop[PHONE].model;
            l.phone=four(phone.at({0,9.22f,0}),a.phone);
            l.normal=four(phone.y);
        }
        if(a.prop[LAPTOP].visible)
            l.screen=four(a.prop[LAPTOP].model.at({0,132,-124}),a.screen);
        if(a.prop[KETTLE].visible){
            auto& vessel=a.prop[KETTLE].model;
            V lip={-134.88f,148.12f,0};
            l.spout=four(vessel.at(lip),a.kettle);
            float burner=take.id=="14"?ss(.998f,1.29f,a.time):take.id=="15"?ss(3.12f,2.671f,a.time):0;
            l.jet=four(-vessel.x,burner);
            auto& early=take.sec(a.time-.307f).prop[KETTLE].model;
            l.drift=four(early.at(lip)-l.spout.xyz);
            // After the boil, steam rises from the cup where the
            // stream breaks the surface. Follow it as June sets down
            // the kettle instead of dragging the plume with her hand.
            if(a.pouring>=0&&a.prop[MUG2].visible){
                auto& cup=a.prop[MUG2].model;
                l.drift=four(cup.at({0,a.teaLevel(),0}),1);
            }
            if(a.shot.item==KETTLE){
                l.key=unit(V{-.41f,.76f,.59f});l.span=654;
                l.keyRGB={2.09f,1.53f,1.08f};
                l.skyRGB={.29f,.359f,.432f};
            }
        }
        return l;
    }
};
} // namespace jf
