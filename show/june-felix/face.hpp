#pragma once
#include "geometry.hpp"

namespace jf {
enum Role {JUNE,FELIX,OKAFOR,ADA};
struct Expression {
    float jaw=0,close=0,press=0,pucker=0,funnel=0,tuck=0,stretch=0,lift=0,lower=0,side=0;
    float tongue=0,th=0,smile=0,wry=0,frown=0,pout=0,cheek=0;
    float blink=0,squint=0,wide=0,droop=0;
    float inner=0,outer=0,knit=0,arch=0;
    float gazeX=0,gazeY=0;
};
struct Head {
    Role who;
    Expression e;
    bool man,elder,kid;
    float convergence,eyeX,eyeR,mouthY;
    float pupil=.558f,moisture=0;
    V complexion,vermilion,brow;
    V tissue{};
    Head(Role id,Expression expr={},float vergence=.7f):who(id),e(expr),man(id==FELIX||id==OKAFOR),elder(id==OKAFOR),kid(id==ADA),convergence(vergence){
        eyeX=elder?33.9f:man?30.46f:kid?33.5f:31.61f;
        eyeR=kid?21.73f:elder?18.85f:man?16.54f:18.13f;
        mouthY=elder?-67.2f:man?-67.642f:kid?-57.1f:-61.94f;
        complexion=rgb(elder?0x734b3a:man?0xb47a52:kid?0xbd835e:0xbf8b6e);
        vermilion=rgb(elder?0x653430:man?0x985747:kid?0xb57262:0xac6059);
        brow=rgb(elder?0x6b6867:man?0x37211c:0x4e2c25);
    }
    float width(float y)const{
        static constexpr P w[]={{-113,0},{-111.5f,11},{-109,17.5},{-104,25.75},{-98,33.4},{-88,44.64},{-78,53.25},
        {-62,63.85},{-41,72.32},{-25,75.63},{-7,76.8},{12,76.5},{36,77},{60,73},{78,63},{92,46},{102,28},{107,12},{108,0}};
        // A taper below the cheekbone, a narrower point on June's chin
        // and the angle of the mandible set lower on her brother.
        float taper=who==JUNE?1.16f*bell((y+85)/27)-1.53f*bell((y+49)/28):
                    who==FELIX?1.28f*bell((y+39)/26)-1.56f*bell((y+87)/24)+1.97f*bell((y+68)/24):0.f;
        return profile(w,y)-taper*ss(-113,-99,y)+(man?3.75f:0.f)*ss(-113,-98,y)*ss(21,-62,y)
            +(kid?5.61f:0.f)*ss(-104,-64,y)*ss(12,-35,y)+(elder?9.35f:0.f)*ss(-113,-87,y)*ss(106,77,y);
    }
    float front(float y)const{
        static constexpr P z[]={{-113,51},{-111,60.5},{-107,65.55},{-100,69.98},{-94,71.7},{-87,72.98},{-80,74.37},
            {-72,77.5},{-64,78.4},{-52,79.5},{-39,80.4},{-25,80},{-12,78},{4,76.5},{18,79},{30,80},{62,74},{84,60},{99,40},{107,15},{108,0}};
        float chin=who==JUNE?-.19f:who==FELIX?.72f:0.f;
        return profile(z,y)+(man?1.82f:0.f)*ss(-42,-91,y)+chin*bell((y+94)/18);
    }
    float back(float y)const{
        static constexpr P z[]={{-113,51},{-111,42},{-105,21},{-95,-2},{-83,-23},{-69,-45},{-53,-73},{-28,-93},
            {0,-101},{35,-99},{58,-89},{80,-70},{98,-45},{107,-16},{108,0}};
        return profile(z,y);
    }
    float jawDrop()const{return 11.85f*e.jaw-1.3f*e.pout;}
    float smile(float side)const{return e.smile+side*e.wry;}
    float browHeight(float x,float s)const{
        float t=(x-9.f)/49.f;
        static constexpr P line[]={{0,18.7},{.22,19.9},{.52,22.26},{.69,22.79},{.85,21.34},{1,16.9}};
        float inner=ss(.91,.12,t);
        return profile(line,t)+e.outer*(4+3*t)+10.43f*e.inner*inner
            -e.knit*(2.15f+6.14f*inner)+e.arch*s*(.74f+1.94f*t)+s*.48f+(man?3.21f-6.25f*t:.86f-1.65f*t);
    }
    // A single surface from the glabella through tip, alae and columella.
    // Nostril colour follows the curved undercut at the base of each ala.
    float nostril(float x,float y)const{
        float side=tanhf(.43f*x),a=fabsf(x);
        float w=(elder?1.38f:man?1.143f:.934f)*(1+.033f*e.smile);
        float tip=kid?-32.12f:elder?-40.74f:man?-38.61f:-34.75f;
        float u=(a-8.68f*w)/(3.17f*w);
        float v=y-tip+7.63f-.21f*side+.28f*e.smile;
        float d=v-(.87f*u-.26f*u*u);
        return bell(u,d/(1.27f+.11f*side));
    }
    float nasalSurface(float x,float y)const{
        float a=hypotf(x,.38f);
        float w=(elder?1.38f:man?1.143f:.934f)*(1+.033f*e.smile);
        float k=kid?.63f:elder?.91f:man?1.027f:.901f;
        float tip=kid?-32.12f:elder?-40.74f:man?-38.61f:-34.75f;
        float v=y-tip;
        // The tip has a steeper return on its underside. The crease
        // hooks around the outer edge of each wing into the nostril.
        float bridge=(man?11.12f:7.36f)*bell(a/(11.12f*w), (y+18)/28.06f)+2.73f*bell(a/12,(y-3)/17);
        // The forward projection and the alae are separate volumes. A
        // hollow between them reveals the round tip even in a full profile.
        float d=a/((man?12.56f:11.94f)*w);
        float e0=(v-.18f)/(v<.18f?(who==FELIX?13.95f:12.91f):14.62f);
        float dome=expf(-.641f*(sq(d)+sq(e0))-.379f*sq(sq(d)+sq(e0)));
        float bulb=(man?15.52f:12.18f)*dome+1.19f*bell(a/(9.32f*w),(v+2.82f)/7.52f);
        bulb+=.67f*bell((a-4.11f*w)/(4.95f*w),(v+.86f)/6.14f);
        // The far ala has to roll away before the silhouette. A narrow
        // peak here produces a second pointed nose on a three-quarter.
        float wing=(man?9.06f:7.65f)*bell((a-13.16f*w)/(5.33f*w),(v+2.69f)/6.62f);
        float septum=4.27f*bell(a/(5.54f*w),(v+10.16f)/4.49f);
        if(who==FELIX||who==JUNE){
            // Broad, offset tip cartilages. Let the alar groove disappear
            // under each wing as it rolls into the philtrum.
            float lobe=a/w-.068f*v;
            float rim=bell((lobe-5.8f)/5.7f,(v+3.41f)/6.24f);
            float side=tanhf(x*.22f);
            bulb+=(1.19f+.31f*side)*rim-(man?2.74f:.755f)*bell(a/9.7f,(v+2.84f)/9.36f);
            bulb-=(man?.287f:.232f)*bell((x-.124f*v)/2.86f,(v+2.86f)/4.47f);
            bulb+=(man?1.39f:.63f)*bell(a/7.97f,(v+8.16f)/4.69f);
            float ridge=bell((lobe-13.38f)/3.88f,(v+3.98f+.51f*side)/4.85f);
            // Set the base back along the maxilla. A far wing nearly
            // level with the tip creates a second silhouette at 55°.
            wing+=(man?1.03f:.91f)*ridge;
            wing-=(man?3.66f:2.73f)*bell((lobe-12.93f)/5.09f,(v+2.79f)/6.71f);
            wing-=(man?.87f:.68f)*bell((lobe-9.7f)/3.61f,(v+3.78f)/5.76f);
            wing-=bell((lobe-10.39f+.18f*v)/1.86f,(v+1.23f)/5.91f)*(man?1.16f:.97f);
            wing-=bell((lobe-15.18f+.203f*v)/3.08f,(v-2.08f)/2.31f)*1.33f;
            septum+=bell(a/5.55f,(v+10.66f)/3.69f)*(man?1.95f:1.61f);
        }
        float boundary=(a-16.73f*w+.12f*v+.041f*sq(v+2.87f));
        float crease=bell(boundary/1.63f,(v+1.46f)/6);
        float rim=bell((a-9.32f*w)/(4.89f*w),(v+5.27f-.19f*(a-9*w))/1.63f);
        float valley=bell((a-9.69f*w-.13f*v)/2.39f,(v+2.67f)/4.83f);
        return (bridge+bulb+wing+septum+.75f*rim-2.79f*nostril(x,y)-1.24f*crease-1.06f*valley)*k*ss(-16.413f,-4.53f,v);
    }
    float nose(float x,float y)const{
        float z=nasalSurface(x,y);
        // Soften just the tip. Preserve the sharper crease of the wing
        // and the dark openings underneath it.
        if(elder||kid||fabsf(x)>15||y< -51||y> -23)return z;
        float v=y+(man?38.61f:34.75f);
        float w=ss(15,7.86f,fabsf(x))*ss(-11.12f,-5.2f,v)*ss(11.36f,6.68f,v);
        if(w>0){
            float a=nasalSurface(x-1.34f,y-1.61f)+nasalSurface(x+1.34f,y+1.61f);
            float b=nasalSurface(x+1.34f,y-1.61f)+nasalSurface(x-1.34f,y+1.61f);
            z=mix(z,(a+b)*.25f,.689f*w);
        }
        return z;
    }
    float contour(float x,float y,float c)const{
        float a=hypotf(x,2.25f)-.054f,s=tanhf(.18f*x);
        float z=mix(back(y),front(y),.5f+.5f*c);
        if(c<=0)return z;
        float dx=a-eyeX;
        float rise=browHeight(a,s);
        float roll=ss(-109,-92,y)*ss(97,60,y)*ss(.04,.55,c);
        z+=roll*((kid?9.15f:man?4.36f:5.05f)*bell((a-43)/25,(y+24-5*e.cheek)/22)
            +3.11f*e.cheek*bell((a-41)/20,(y+23)/16)
            -(man?7.01f:5.63f)*bell(dx/23,(y-3.14f)/17.7f)+2.3f*bell((a-39)/34,(y-2)/28)
            +(man?5.48f:3.33f)*bell(dx/26,(y-rise+1)/10.75f)
            -1.63f*bell((a-64)/16,(y-6)/20)
            +3.26f*bell(a/32,(y-mouthY-3)/24)
            -(1.06f*e.smile+.173f)*bell((a-21-.54f*(-y-47))/5.1f,(y+52)/14)
            +2.77f*bell((a-34)/25,(y+56)/26)
            -1.66f*bell(a/17,(y-mouthY+13)/4.11f)
            +2.41f*bell(a/21,(y+96)/13)
            -.76f*bell(a/2.6f,(y-mouthY-9)/5)
            +.7f*bell((a-4.3f)/2,(y-mouthY-9)/5.8f)
            +nose(x,y));
        if(!elder&&!kid){
            // The two sides of the mentalis gather under the mouth.
            float chinPinch=bell((x-.76f)/3.94f,(y+95.81f)/6.32f);
            float chinBulge=bell((a-9.62f)/8.9f,(y+95.13f)/9.36f);
            z+=roll*(man?.88f:.44f)*(chinBulge-.62f*chinPinch);
            float cheek=(y+36-5.37f*e.smile);
            float pout=(a-23.47f+.44f*(y+52)+1.72f*e.smile);
            float hollow=bell((a-48)/14,(y+50)/16);
            float pull=sat(smile(s)*.97f+.27f*e.cheek);
            float path=a-(man?19.6f:16.3f)+.632f*(y+45)-1.72f*pull;
            float furrowWeight=ss(-38,-48,y)*ss(-68,-52,y);
            // Cushions of the cheek rise into the lower lid and tighten
            // at the nasolabial fold. Small bilateral differences survive
            // even when the two sides have identical animation controls.
            z+=roll*((man?2.36f:2.73f)*bell((a-36)/22,cheek/19)
               +pull*((man?1.44f:1.19f)*bell((a-45)/17,cheek/15)
                      +furrowWeight*(1.12f*bell((path-7)/5.61f)-1.31f*bell(path/2.97f)))
               +(.66f*s+.49f)*bell((a-25)/28,(y+34)/26)
               +e.smile*(2.32f*bell((a-34)/16,cheek/14)-.94f*bell(pout/2.68f,(y+53)/14))
               -(man?.87f:.18f)*hollow-.31f*bell((pout+4.5f)/3,(y+51)/9)
               -.51f*e.knit*bell((a-4.78f)/1.75f,(y-23)/9.56f));
            // The upper cheek tucks beneath the rim of the orbit. A
            // restrained tear trough turns out at the cheekbone.
            float bag=y+14.72f-.0091f*sq(dx)-.047f*dx-2.78f*e.cheek;
            float temple=ss(44,55,a)*ss(74,57,a);
            float lift=ss(.235f,.884f,.71f*e.inner+.66f*e.outer);
            // A momentary furrow follows an eyebrow up the forehead.
            float furrow=y-39.14f-.216f*(rise-22)+2.37f*sinf(.086f*x+1.34f);
            z-=lift*ss(.44f,.89f,c)*bell(a/42.f)*((man?.47f:.29f)*bell(furrow/1.63f)
                      +.253f*bell((furrow-6.4f)/1.96f));
            z+=roll*((man?1.12f:.58f)*bell((a-34)/19,(bag-2.41f)/4.24f)
                -(man?.437f:.255f)*bell((a-29)/18,(bag+1.46f)/2.15f)
                -.23f*(e.squint+.51f*e.smile)*temple*
                   (bell((y+.36f*(a-53)+2)/1.31f)+bell((y-.29f*(a-51)-2)/1.56f)));
        }
        if(elder){
            // Weight carried low in the cheeks, heavier orbital ridge and
            // characteristic bags, laughter lines and shallow forehead furrows.
            float bag=y+14.f-.0097f*sq(dx);
            float fold=a-24+.48f*(y+49)+2.31f*e.smile;
            z+=roll*(5.86f*bell((a-46)/25,(y+56)/28)
                +2.56f*bell((a-40)/28,(y+18)/9)
                -.86f*bell(bag/1.81f,dx/21)
                -.45f*bell((bag+3.63f)/1.74f,dx/19)
                +1.7f*bell(dx/23,(y-rise)/13)
                -1.85f*bell(fold/2.41f,(y+58)/17)
                +1.03f*bell((fold-5.53f)/3.65f,(y+55)/17)
                -.68f*bell((a-4)/2,(y-26)/9));
            z-=creasePattern(a,y)*.416f;
        }
        return z;
    }
    float creasePattern(float x,float y)const{
        float wrinkle=0;
        for(int k=-1;k<=1;k++){
            float line=44+6.26f*k+2.11f*sinf(.116f*x+k)+e.inner*1.64f;
            wrinkle+=bell((y-line)/1.21f,x/39);
            float fan=-1.34f+k*.53f*(x-48)-.097f*(x-48);
            wrinkle+=bell((y-fan)/1.12f,(x-56)/7);
        }
        return wrinkle;
    }
    float grey(float a,float y)const{
        // A shaped beard with a separate moustache. Use the rest surface
        // coordinate so the whiskers stay rooted when the mouth opens.
        float jaw=ss(-75,-84,y-.648f*a)*ss(-27,-49,y);
        jaw*=ss(20,38,a)+ss(-77,-87,y)*ss(38,20,a);
        float link=ss(63,82,a)*ss(-14,-39,y);
        float moustache=ss(36,26,a)*bell((y+58.1f+4.83f*sq(a/28))/5.12f);
        return sat(std::max(jaw+link,moustache*1.17f));
    }
    float plane(float x,float y)const{return contour(x,y,root(1-sq(x/std::max(.1f,width(y)))));}
    struct Eye {
        float q,d,peak,upper,lower;
    };
    Eye orbit(float x)const{
        float a=fabsf(x),s=x<0?-1:1;
        float q=(a-eyeX)/eyeR;
        float d=fabsf(q);
        float bell=powf(sat(1-q*q),man?.559f:.613f);
        float tilt=(man?.436f:1.129f)*std::clamp(q,-1.f,1.f);
        float mid=ss(1.5f,.7f,d)*(tilt+e.gazeY*(man?10.076f:12.362f)-.094f+e.cheek*.65f+s*.19f);
        float b=sat(e.blink);
        float shut=mid-3.42f*bell;
        float top=mid+bell*((kid?11.98f:elder?11.62f:man?11.66f:10.22f)+3.327f*e.wide+(man?6.37f:10.83f)*std::min(0.f,e.gazeY)-3.07f*e.droop-3.23f*e.squint+.78f*q+.61f*s*e.arch);
        // The lower lid follows the cornea less than the upper lid as
        // attention drops to a page. This narrows the opening naturally.
        float low=mid+bell*(-4.9f*std::min(0.f,e.gazeY)+(kid?-8.92f:man?-10.119f:-9.037f)+3.21f*e.squint+1.98f*e.cheek-.21f*q+.29f*q*q);
        if(elder){
            top-=bell*(1.47f+.59f*q);
            low+=bell*(.496f-.34f*q);
        }
        // The tarsal plate rides on the eye. On a downward glance it
        // rolls over the iris and the lower margin gives way beneath it.
        // A broad grin raises the outer cheek without exposing a white
        // crescent over the pupil. Keep the inner corner almost still.
        float down=ss(-.012f,-.212f,e.gazeY);
        float follow=bell*(.81f+.19f*ss(-1.f,.22f,q))*(1-.22f*sat(e.wide));
        float happy=ss(.19f,.86f,smile(s));
        top-=follow*((man?2.42f:1.74f)*down+(man?.519f:.312f)+.282f*happy);
        low+=follow*(.77f*happy*ss(-.6f,.53f,q)-(man?2.72f:1.61f)*down);
        shut-=follow*1.59f*down;
        return {q,d,bell,mix(top,shut,b),mix(low,shut,b)};
    }
    float cornea(float x,float y)const{
        float dx=fabsf(x)-eyeX;
        // Tangent plane slopes back towards the temples. The corneal bulge
        // stays continuous under both lids even in the closed-eye pose.
        return (man?69.63f:70.83f)-.374f*dx-30.21f+root(30.21f*30.21f-dx*dx*.973f-y*y);
    }
    float lid(float x,float y,float z,float edge,bool upper,Eye o)const{
        float distance=fabsf(y-edge);
        float lateral=ss(1.26f,.99f,o.d);
        float sphere=cornea(x,y);
        float blend=ss(upper?12.f:10.f,0.f,distance)*lateral;
        float upperDistance=5.82f+.57f*o.q-1.26f*sq(o.q);
        float crease=upper?(man?1.47f:1.392f)*bell((distance-upperDistance)/1.43f)*(1-.91f*e.blink):
            .24f*bell((distance-3.44f)/1.47f);
        float volume=(upper?1.57f:.82f)+(upper?1.41f:.481f)*bell((distance-1.42f)/1.47f);
        return mix(z,sphere+volume,blend)-crease*lateral;
    }
    float mouthWidth()const{
        float draw=sat(.91f*e.pucker+.73f*e.funnel);
        return (kid?21.34f:elder?28.79f:man?27.173f:22.46f)
               +(man?9.65f:8.41f)*(1-.674f*draw)*e.smile+2.77f*e.stretch-4.83f*e.pucker-3.71f*e.funnel;
    }
    struct Mouth {float q,in,top,low;};
    Mouth lips(float x)const{
        float w=mouthWidth(),k=(x-2*e.side)/w;
        float q=fabsf(k);
        float tip=smile(x<0?-1.f:1.f);
        float round=sat(e.pucker+.73f*e.funnel);
        // The lip seal travels inwards on round vowels. The fleshy
        // vermilion border can stay broad even for a small round aperture.
        float opening=1-.272f*e.pucker-.228f*e.funnel+.078f*e.jaw*round;
        float d=q/opening;
        float arc=powf(sat(1-d*d),.581f-.089f*round)*ss(1,.894f,d);
        float th=sat(e.th)*(1-sat(e.tuck));
        float aperture=(.054f+e.jaw*18.26f+e.lift*3.39f+e.lower*2.76f+e.funnel*3.19f+e.pucker*2.07f+e.smile*4.66f+2.35f*th)
            *(1-ss(.16f,.88f,e.close))*(1-.585f*sat(e.tuck));
        float line=(mouthY-.35f*bell(q/.26f)+.12f*bell((q-.37f)/.24f)
            +ss(.096f,1.108f,q)*(11.93f*tip-5.58f*e.frown-1.03f*e.jaw)*(1-.54f*round)
            -e.jaw*1.34f+e.pout*1.63f+e.tuck*.74f+.36f*k);
        line+=round*bell(q/.77f)*.69f;
        line+=.713f*e.side*bell((q-.67f)/.417f)+(man?.339f:.22f)*e.smile*bell((k-.64f)/.51f);
        float top=line+((.26f+.108f*round)*aperture+e.lift*1.54f+e.smile*3.24f-.19f*th)*arc;
        return {q,arc,top,top-aperture*arc};
    }
    V faceColor(float x,float y,float c)const{
        float a=fabsf(x),s=x<0?-1:1;
        float cheek=bell((a-43)/24,(y+25)/16);
        float tip=bell(x/15,(y+39)/11);
        float socket=bell((a-eyeX)/25,(y-2)/16);
        float under=bell((a-eyeX)/23,(y+11)/7);
        float shadow=bell((a-eyeX)/23,(y-browHeight(a,s)+6)/8);
        float wing=ss(.19f,.94f,nostril(x,y));
        V col=complexion;
        col*=1.f+V{.032f,-.057f,-.028f}*cheek+V{.067f,-.083f,-.052f}*tip;
        float v=y+(kid?32.12f:elder?40.74f:man?38.61f:34.75f);
        float wingEdge=(a-(elder?22.9f:man?19.f:16.19f)+.13f*v+.043f*sq(v+2.87f));
        col*=1-.164f*bell(wingEdge/2.81f,(v+1.71f)/7.26f);
        float ala=bell((a-(man?14.f:11.f))/5.36f,(v+4.13f)/5.54f);
        col*=1+V{.022f,-.096f,-.088f}*ala;
        col*=1.f-V{.11f,.203f,.183f}*(socket+.43f*shadow+.17f*under);
        col=mix(col,rgb(0x58241e),wing*.982f);
        col*=1-.113f*bell((a-(man?10:8))/6,(v+8.23f)/2.41f);
        col*=1+V{.037f,.029f,.014f}*bell(a/8,(v+.833f)/5);
        if(!kid&&!elder){
            float bag=y+14.71f-.009f*sq(a-eyeX)-.047f*(a-eyeX)-2.78f*e.cheek;
            col*=1-V{.097f,.094f,.055f}*(man?1.f:.779f)*bell((a-29)/20,(bag+1.44f)/3.67f);
            col*=1+V{.041f,.031f,.022f}*bell((a-35)/19,(bag-2.1f)/3.45f);
            col*=1-.086f*e.smile*bell((a-23+.49f*(y+52)+1.41f*e.smile)/2.436f,(y+52)/9);
        }
        col*=1-.081f*bell(x/14,(y+(kid?41:man?47:46))/4);
        if(man){
            float stubble=ss(-51,-77,y-.31f*a)*(1-.63f*bell(x/20,(y+68)/12));
            stubble=std::max(stubble,ss(-29,-63,y)*ss(41,68,a));
            stubble=std::max(stubble,1.07f*bell(x/24,(y+58+3.4f*sq(a/21))/5.4f));
            col=mix(col,rgb(elder?0x9c8a79:0x473439),.427f*stubble);
        }
        if(elder){
            col*=1-.131f*creasePattern(a,y);
            col*=1-.179f*bell((y+14-.0097f*sq(a-eyeX))/1.82f,(a-eyeX)/20);
            col*=1-.106f*bell((a-24+.48f*(y+49)+2.31f*e.smile)/2.61f,(y+58)/17);
            col*=1+V{.02f,.028f,.077f}*under;
        }
        if constexpr(!highDetail)return mix(complexion,col,ss(.05,.46,c));
        float nape=ss(-.218f,-.62f,c)*ss(-81.f,-58.f,y)*ss(-38.f,-56.f,y);
        V root=mix(complexion,baseBeard(),(man?.659f:.515f)*nape);
        return mix(root,col,ss(.05,.46,c));
    }
    Vertex skin(float theta,float y0,bool upperEye,bool upperLip)const{
        float c=cosf(theta);
        float sn=sinf(theta);
        float x=width(y0)*sn,y=y0;
        float xe=width(0)*sn, xm=width(mouthY)*sn;
        Eye o=orbit(xe);
        float edge=upperEye?o.upper:o.lower;
        Mouth m=lips(xm);
        float seam=upperLip?m.top:m.low;
        float eyeRamp=ss(33,0,fabsf(y0))*ss(1.56f,1.15f,o.d)*ss(.15,.48,c);
        float oralRamp=ss(34,0,fabsf(y0-mouthY))*ss(1.72f,1.03f,m.q)*ss(.15,.48,c);
        if(upperLip&&!kid&&!elder){
            // A smile lifts the alae a little, without also drawing the
            // columella and upper lip into the same upward-facing wedge.
            float alar=ss(11.1f,22.9f,y0-mouthY)*ss(25,11,fabsf(x));
            oralRamp*=1-.675f*alar;
        }
        // Spread changes at the corners into the cheek over the first
        // few loops. A deformed lower lip otherwise leaves a vertical
        // crease all the way down to the chin on an open vowel.
        float purse=sat(e.pucker+.685f*e.funnel);
        float soften=ss(0,12-4*purse,fabsf(y0-mouthY))*ss(.51f-.38f*purse,.97f-.374f*purse,m.q);
        if(oralRamp>0&&soften>0){
            float span=(6.5f+.76f*purse)*soften;
            auto l=lips(xm-span),r=lips(xm+span);
            auto q=lips(xm-span*.5f),s=lips(xm+span*.5f);
            float average=upperLip?.14f*(l.top+r.top)+.36f*(q.top+s.top):
                                   .14f*(l.low+r.low)+.36f*(q.low+s.low);
            seam=mix(seam,average,soften*.94f);
        }
        float lidBlend=ss(0,11,fabsf(y0))*ss(.42f,1.09f,o.d);
        float eyelid=edge;
        if(eyeRamp>0&&lidBlend>0){
            float span=4.7f*lidBlend;
            auto l=orbit(xe-span),r=orbit(xe+span);
            eyelid=mix(edge,upperEye?.5f*(l.upper+r.upper):.5f*(l.lower+r.lower),.86f*lidBlend);
        }
        y+=eyeRamp*eyelid+oralRamp*(seam-mouthY);
        x=mix(x,xe,eyeRamp);x=mix(x,xm,oralRamp);
        float z=contour(x,y0,c);
        if(oralRamp>0)z=mix(z,plane(x,y0),ss(.4f,.96f,c)*oralRamp);
        V col=faceColor(x,y,c);
        float wet=0;
        float r=.57f;
        if(eyeRamp>.001f){
            z=lid(x,y,z,edge,upperEye,o);
            // Fade the shadow of the tarsal plate into the bone. The outer
            // corner rises subtly with a smile.
            float arc=ss(1.29f,.92f,o.d);
            col*=1-V{.066f,.117f,.094f}*arc*bell((y-edge-(upperEye?1.6f:-1.38f))/(upperEye?3.47f:1.64f));
            float d=fabsf(y-edge);
            float lid=ss(1.14f,.94f,o.d);
            col*=1-(upperEye?(man?.33f:.48f):.057f)*lid*bell(d/1.2f);
            if(upperEye)col*=1-.213f*lid*bell((d-5.48f-.55f*o.q+1.02f*sq(o.q))/1.27f)*(1-e.blink);
            else col=mix(col,rgb(0xf59a7d),lid*.24f*bell(d/.86f));
        }
        if(oralRamp>.001f){
            float d=fabsf(y-seam);
            float w=(upperLip?4.91f+1.32f*bell((m.q-.313f)/.271f)-.68f*bell(m.q/.19f):6.47f+.39f*bell((m.q-.34f)/.364f))
                *(1-.24f*e.press-.143f*e.smile+.177f*e.pucker)*(elder?1.22f:kid?.87f:man?.92f:1.f);
            float shape=powf(sat(1-m.q*m.q),.774f+.361f*purse);
            float lip=ss(w*shape+1.23f,w*shape-.46f,d)*ss(1.1f,.92f,m.q);
            float roll=bell((d-w*.42f)/(w*.889f));
            float corner=bell((m.q-1.f)/.137f,d/2.48f);
            float push=4.56f*e.pucker+2.18f*e.funnel;
            z+=push*bell(m.q/.94f,d/10.f);
            z+=purse*(1.2f*bell((m.q-.61f)/.28f,d/5.f)-1.18f*bell((m.q-1.13f)/.196f,d/5.9f));
            z+=shape*((upperLip?3.43f:4.59f)*roll-1.15f*bell(d/1.19f)
                -(upperLip?0.f:3.62f*e.tuck)*bell(d/5));
            z+=upperLip?.41f*bell(m.q/.22f,d/2.19f):.36f*bell((m.q-.28f)/.31f,d/1.96f);
            z+=.032f*sinf(x*2.57f+.96f*sinf(x*3.91f)+.18f*d)*lip;
            z-=1.37f*corner+.98f*e.smile*bell((m.q-1.09f)/.19f,(d-3)/6);
            // A shallow crease flattens where the lower lip turns in.
            // The central cushion and the two side lobes roll differently.
            float line=bell((d-w*.44f)/(w*.65f));
            z+=line*lip*(upperLip?.69f*bell(m.q/.22f):
                 .53f*bell((m.q-.26f)/.228f)-.204f*bell(m.q/.15f));
            z+=.042f*sinf(x*4.378f+d*.764f)*line*lip;
            z-=.46f*bell((d-w-2.3f)/2.1f)*shape*(upperLip?.27f:.98f);
            // The corner pinches the cheek into a short raised fold.
            // Stays outside the sealed edge during a round vowel.
            if(!kid&&!elder){
                float pull=sat(smile(x<0?-1.f:1.f)*1.12f);
                float valley=bell((m.q-1.139f-.015f*d)/.123f,(d-1.13f)/5.31f);
                float volume=bell((m.q-1.302f-.024f*d)/.16f,(d-2.88f)/9.25f);
                float weight=ss(.021f,.718f,pull)*(1-.63f*purse);
                z+=weight*(.896f*volume-.627f*valley);
                col*=1-weight*(.09f*valley-.029f*volume);
            }
            V shade=vermilion*(upperLip?.926f:1.12f);
            col=mix(col,shade,lip*.96f);
            col*=1.f-.29f*corner-.431f*ss(1.04f,.91f,m.q)*bell(d/.72f);
            col*=1.f+.069f*lip*bell((d-2.75f)/1.24f)*(upperLip?.22f:1.f);
            r=mix(r,upperLip?.481f:.364f,lip);
            if constexpr(highDetail)wet=lip*(.62f+.38f*bell(d/(upperLip?2.13f:3.97f)));
        }
        float tipY=kid?-32.12f:elder?-40.74f:man?-38.61f:-34.75f;
        float v=y0-tipY;
        float center=bell(x/(man?9.76f:8.83f),(v+2.31f)/5.67f)*ss(.81f,.97f,c);
        y-=center*(man?.71f:.12f);
        float follow=ss(mouthY,-101,y0)*mix(ss(-.77,.42,c),1.f,ss(-86,-109,y0));
        float shorten=kid?16.17f:elder?0.f:man?7.41f:8.14f;
        y+=shorten*sq(ramp(mouthY,-113,y0));
        y-=follow*jawDrop();
        z-=follow*e.jaw*3.5f;
        if(elder){
            float weight=grey(fabsf(x),y0)*ss(-.137f,.285f,c);
            // The chin is a pole. Give every meridian the same displacement
            // where it closes to keep a speaking silhouette watertight.
            float depth=weight*ss(-113,-104,y0);
            y-=6.23f*ss(-81,-113,y0);
            x+=3.41f*depth*sn;
            z+=3.73f*depth*c;
            col=mix(col,rgb(0x65615f),weight*.964f);
            r+=weight*.16f;
        }
        // Settle the cheek pad on the zygomatic arch after a turn.
        // Pin the edges of the eyelid, the nose and the lip seam.
        float drag=ss(.12f,.53f,c)*ss(-16,-28,y0)*ss(-62,-49,y0)
                   *bell((fabsf(x)-45)/19,(y0+33)/23);
        V pos=V{x,y,z}+tissue*drag;
        Vertex vert(pos,Paint(col,SKIN,r),Q{theta*78,y0,float(who+1)+.25f*wet,x});
        // Keep lash roots, nostrils and the vermilion border crisp in
        // the subsurface diffusion pass, while retaining soft cheeks.
        float local=bell((y-edge)/4)*eyeRamp+.96f*bell((y-seam)/6.8f)*oralRamp;
        local+=.88f*bell((y+(kid?38.7f:man?45.f:42.f))/6.4f,x/16.f)*ss(.84f,.92f,c);
        vert.c.w=1-.78f*sat(local);
        return vert;
    }
    static constexpr int sections=328,commissureSpans=186;
    static float meridian(float u){
        float a=u*2-1;
        return a*(1.206f+(pi-1.206f)*sq(sq(a)));
    }
    static float lipAngle(int i){
        return meridian(float(i+(sections-commissureSpans)/2)/sections);
    }
    void shell(Mesh& g)const{
        // Loops are cut at the canthi and the lip seal. Bias the sampling toward
        // creases at the corners, away from the back of the skull.
        constexpr int n=sections;
        auto band=[&](float lo,float hi,int count,bool upperEye,bool upperLip){
            return g.patch(n,count,[&](float u,float t){
                float theta=meridian(u);
                float b=mix(t,.5f-.5f*cosf(t*pi),.61f);
                return skin(theta,mix(lo,hi,b),upperEye,upperLip);
            },true);
        };
        auto chin=band(-112.999f,mouthY,54,false,false);
        auto mid=band(mouthY,0,92,false,true);
        auto scalp=band(0,107.999f,72,true,true);
        for(int i=0;i<=n;i++){
            auto weld=[&](int a,int b){
                auto &v=g.v[a+i],&w=g.v[b+i];
                if(len(v.p.xyz-w.p.xyz)<.002f){
                    V s=unit(v.n.xyz+w.n.xyz);v.n.xyz=s;w.n.xyz=s;
                }
            };
            weld(chin+54*(n+1),mid);weld(mid+92*(n+1),scalp);
        }
    }
    void eyes(Mesh& g)const{
        for(float s:{-1.f,1.f}){
            // The visible corneal cap is sewn to the aperture. The iris moves
            // independently under it, with eyelid contact and a wet lower rim.
            auto point=[&](float q,bool top){
                float x=s*(eyeX+eyeR*q);Eye o=orbit(x);
                float y=top?o.upper:o.lower;
                return V{x,y,cornea(x,y)+1.42f};
            };
            // Keep topology stable through a blink. The covered cap
            // collapses under the join and stays behind the lashes.
            {
                g.patch(72,26,[&](float u,float t){
                    float q=2.06f*u-1.03f;
                    float x=s*(eyeX+q*eyeR);
                    auto o=orbit(x);
                    float y=mix(o.lower-.87f,o.upper+.87f,t);
                    float z=cornea(x,y)+.33f-2.06f*ss(.881f,.999f,e.blink);
                    float dx=x-s*eyeX,dy=y;
                    float ix=(dx-22.07f*e.gazeX+s*convergence)*(1+.083f*sq(q));
                    float iy=dy-(man?24.7f:22.64f)*e.gazeY-(man?.614f:.974f);
                    V n=unit(V{dx/28+s*.21f,dy/28,1});
                    float shade=(.096f+.904f*ss(o.upper+.62f,o.upper-9.58f,y))*(.46f+.54f*ss(o.lower-.57f,o.lower+2.64f,y));
                    Vertex surface(V{x,y,z},Paint(0xfcece0,EYE,.24f),
                        Q{ix/(kid?10.64f:man?8.818f:9.72f),iy/(kid?10.42f:man?9.162f:10.02f),shade,q},n);
                    surface.c.w=pupil;
                    return surface;
                },false,s);
            }
            for(bool top:{false,true}){
                Paint liner(top?(man?0x4a241f:0x231519):0xaf6e5e,top?MATTE:LIP,top?.58f:.35f);
                g.tube(62,9,[&](float t){
                    float q=t*2-1;
                    V p=point(q,top);
                    float radius=(.14f+powf(sinf(t*pi*.999f),.55f)*(top?(man?.648f:1.49f)*(.58f+1.06f*t):.212f));
                    return four(p+Z*.12f,radius);
                },liner,Y,top?1.04f:.81f);
            }
            // Water line, small caruncle and the outward sweep of the
            // upper lash line. Keep their ends anchored to the canthi.
            {
                // A concave strip from the lid margin back to the eye.
                // Preserve the inner canthus and follow the actual blink.
                g.patch(71,8,[&](float u,float t){
                    float q=1.89f*u-.959f;
                    float x=s*(eyeX+eyeR*q);
                    Eye o=orbit(x);
                    float pool=.63f+.48f*bell((q+.31f*s)/.5f);
                    float load=moisture*pool;
                    float h=(.464f+1.15f*load)*ss(.99f,.67f,fabsf(q))*(1-e.blink);
                    float y=mix(o.lower+.044f,o.lower+h,t);
                    float roll=1.62f-1.37f*sqrtf(t);
                    float z=cornea(x,y)+roll+.21f*load-2.1f*ss(.872f,.998f,e.blink);
                    return Vertex(V{x,y,z},Paint(0xb67b69,MENISCUS,.17f),Q{q,t,load,s});
                },false,s);
                if constexpr(highDetail){
                    // A shallow fold of conjunctiva seated between the wet
                    // margins, shrinking with the remaining gap during a blink.
                    g.patch(22,12,[&](float u,float t){
                        float q=-.998f+u*(.149f+.025f*sinf(pi*t)-.045f*t);
                        float x=s*(eyeX+eyeR*q);
                        Eye o=orbit(x);
                        float base=mix(o.lower,o.upper,.023f+.977f*t);
                        float y=mix(base,o.lower,ss(.238f,1,u)*(.84f+.16f*u));
                        float mound=bell((u-.452f)/.35f,(t-.42f)/.423f);
                        float fold=bell((u-.728f-.05f*sinf(t*pi))/.116f);
                        float z=cornea(x,y)+.311f+.572f*mound+.163f*fold+.692f*(1-u)
                                 -1.41f*ss(.69f,.98f,e.blink);
                        V dye=mix(rgb(0x813b37),rgb(0xbb7166),.63f*mound+.31f*fold);
                        return Vertex(V{x,y,z},Paint(dye,LIP,.289f));
                    },false,s);
                }else{
                    auto p=point(-.981f,false);
                    g.oval(p+V{s*.39f,.239f,-.089f},{1.28f,.88f*std::max(.015f,1-e.blink),.67f},Paint(0xa25752,LIP,.36f),14,9);
                }
            }
            if(!man&&!kid){
                g.tube(24,7,[&](float t){
                    V p=point(.73f+(highDetail?.232f:.27f)*t,true);
                    p+=highDetail?V{3.67f*s*t*t,3.79f*t*t,.45f-.68f*t*t}
                                 :V{4.53f*s*t*t,3.33f*t*t,.57f-.68f*t*t};
                    return four(p,1.44f*sq(1-t)+.12f);
                },Paint(0x321516,MATTE,.64f));
            }
            Dice rng{uint32_t(s>0?27:72)};
            if constexpr(highDetail){
                for(int i=0;i<(man?49:93);i++){
                    float f=(i+rng())/(man?49:93);
                    float q=.932f-1.68f*powf(f,1.316f);
                    float fan=.13f*sinf(q*44+s)*q;
                    V base=point(q,true),d={s*(.983f+q*1.2f+fan),.682f+q*.538f-1.87f*e.blink,1.94f};
                    float r=(man?.947f:2.03f)*rng.range(.714f,1.218f)*(.93f+.174f*q);
                    g.tube(5,4,[&](float t){
                        return four(base+r*t*(d+Y*(t-.55f)*1.17f),(.217f+.014f*q)*(1-t*.96f));
                    },Paint(0x251616,HAIR,.62f));
                }
                for(int i=0;i<(man?21:41);i++){
                    float q=.913f-1.45f*powf((i+rng()*1.79f)/(man?22:42),1.34f);
                    V base=point(q,false);
                    V d={s*(.55f+q),-.51f-.42f*q,1.26f};
                    float r=(man?.68f:1.36f)*rng.range(.7f,1.27f);
                    g.tube(4,3,[&](float t){
                        return four(base+r*t*(d-Y*(.45f*t)),.113f*(1-.94f*t));
                    },Paint(0x50322b,HAIR,.81f));
                }
            }else{
                for(int i=0;i<(man?34:78);i++){
                    float q=1-1.86f*powf(rng(),1.21f);
                    V base=point(q,true),d={s*(1.18f+q*1.17f),.64f+q*.48f-1.87f*e.blink,1.94f};
                    float r=(man?.947f:2.03f)*rng.range(.75f,1.24f)*(.91f+.23f*q);
                    g.tube(5,4,[&](float t){
                        return four(base+r*t*(d+Y*(t-.55f)*1.17f),(.268f+.014f*q)*(1-t*.96f));
                    },Paint(0x251616,HAIR,.62f));
                }
                for(int i=0;i<(man?14:26);i++){
                    float q=rng.range(-.48f,.973f);
                    V base=point(q,false);
                    V d={s*(.55f+q),-.51f-.42f*q,1.26f};
                    float r=(man?.68f:1.36f)*rng.range(.7f,1.27f);
                    g.tube(4,3,[&](float t){
                        return four(base+r*t*(d-Y*(.45f*t)),.147f*(1-.94f*t));
                    },Paint(0x50322b,HAIR,.81f));
                }
            }
            auto path=[&](float t,float off){
                float x=mix(8.92f-1.78f*e.knit,(man?56.411f:56.72f)+s*.817f,t);
                x+=(man?.62f:-.32f)*ss(.733f,.095f,t);
                float y=browHeight(x,s)+off+.41f*cosf(t*4.85f+.52f*s)+.167f*sinf(t*12.1f-.64f*s);
                float arc=bell((t-.697f)/.233f);
                y+=(man?.47f:.858f)*arc-.874f*ss(.81f,1,t)+.51f*s*ss(0,.69f,t);
                return V{s*x,y,plane(x,y)+.5f};
            };
            if constexpr(highDetail){
                // Regrowth at the head stands more upright. Strokes from
                // the upper and lower edges meet along the tail. Only the
                // interior needs a dense undercoat.
                auto thick=[&](float t){
                    float radius=kid?2.68f:man?4.36f:3.45f;
                    return radius*root(1-sq(sat(1-t/.149f)))*(1.04f-.089f*t+.072f*sinf(t*5.1f))
                           *powf(ss(1.022f,.691f,t),.614f);
                };
                g.tube(57,14,[&](float t){
                    return four(path(t,0),thick(t)*(.71f+.034f*sinf(pi*t)));
                },Paint(brow*.87f,HAIR,.81f),Z,.343f);
                for(int i=0;i<(man?561:492);i++){
                    float u=rng.range(.001f,.94f),lift=ss(.423f,.03f,u);
                    float w=rng.range(.061f,.169f)*(1-.554f*lift);
                    float v=std::min(1.017f,u+w),pos=rng.sym();
                    float start=pos*(.944f+.039f*lift)-.021f*lift;
                    float end=std::clamp(.723f*pos+.094f+.574f*lift+rng.sym()*.217f,-1.f,1.039f);
                    float bend=rng.range(-.09f,.145f)+.082f*lift;
                    float turn=rng.range(.015f,.33f);
                    float r=rng.range(.088f,.163f);
                    g.tube(6,4,[&](float t){
                        float q=mix(u,v,t),mid=sinf(t*pi);
                        float a=mix(start,end,t)+mid*bend;
                        float size=mix(thick(q),thick(std::max(.101f,q)),.27f);
                        V p=path(q,a*size);
                        p.z+=.289f*size*root(1-.891f*a*a)+.172f+turn*mid-.617f*sq(1-t);
                        float width=.174f+.826f*ss(.0f,.258f,t);
                        return four(p,r*width*(1-.978f*powf(t,1.48f)));
                    },Paint(brow*rng.range(.48f,1.39f),HAIR,.748f),Y,.82f);
                }
            }else{
                auto thick=[&](float t){return (kid?2.61f:man?4.19f:3.264f)*root(1-sq(sat(1-t/.113f)))*(1.02f-.12f*t+.09f*sinf(t*5.1f))*powf(ss(1.044f,.731f,t),.541f);};
                g.tube(46,12,[&](float t){return four(path(t,0),thick(t)*.874f);},Paint(brow*.824f,HAIR,.77f),Z,.471f);
                for(int i=0;i<337;i++){
                    float u=rng.range(-.012f,.967f),fl=rng.sym(),w=rng.range(.058f,.158f);
                    float h=thick(u),r=rng.range(.113f,.205f);
                    g.tube(5,4,[&](float t){
                        float q=mix(u,std::min(1.034f,u+w),t);
                        float lift=ss(.54f,.08f,u);
                        float a=mix(fl*.911f-.16f-.34f*lift,fl*.88f+.193f+.35f*lift,t);
                        V p=path(q,a*thick(q));
                        p.z+=.432f*mix(h,thick(q),t)*root(1-a*a)+.211f+.195f*sinf(t*pi);
                        return four(p,r*(1-.96f*t));
                    },Paint(brow*rng.range(.49f,1.438f),HAIR,.74f));
                }
            }
        }
    }
    void oral(Mesh& g)const{
        // Repeat the actual lip boundary, including the animated pout.
        // At a grazing angle a separate oval leaves a strip of daylight
        // behind the lip. Both rolls end on the same dark back wall.
        constexpr int spans=commissureSpans;
        std::array<V,spans+1> seam[2];
        for(int i=0;i<=spans;i++){
            float angle=lipAngle(i);
            for(int s:{0,1}){
                V p=skin(angle,mouthY,false,s!=0).p.xyz;
                // The aperture ends at the commissures. Sink excess
                // material into the cheeks beyond those two vertices.
                p.z-=5.7f*ss(1.021f,1.28f,lips(p.x).q);
                seam[s][i]=p;
            }
        }
        auto fold=[&](int i,int s,float t){
            V p=seam[s][i],other=seam[1-s][i];
            float seal=sat(fabsf(p.y-other.y)/2.6f);
            float inward=ss(0,.28f,t);
            p.y+=(s?1:-1)*seal*(.34f*inward+2.69f*t*t-.14f*sinf(9*t));
            p.z=mix(p.z,(p.z+other.z)*.5f,inward)-t*(24.8f+.0049f*sq(p.x));
            return p;
        };
        g.patch(spans,2,[&](float u,float t){
            int i=lroundf(u*spans);
            V p=mix(fold(i,0,1),fold(i,1,1),t);
            return Vertex(p,Paint(rgb(0x340c18)*(1-.36f*t),LIP,.95f),Q{u,t,-8,1},Z);
        });
        for(int s:{0,1}){
            g.patch(spans,12,[&](float u,float v){
                float t=.41f*v+.59f*v*v;
                V p=fold(lroundf(spans*u),s,t);
                V tissue=mix(vermilion*.76f,rgb(0x39131e),ss(.011f,.42f,t));
                return Vertex(p,Paint(tissue,LIP,.56f),Q{u*108,t*27,-8,t});
            },false,s?-1:1);
        }
        // Each crown has its own curvature, incisal edge, interdental
        // seam and occlusion under the lip. Lower roots recede with
        // the jaw instead of crossing the skin on a wide vowel.
        float round=sat(e.pucker+.69f*e.funnel);
        float jaw=e.jaw*(1-.64f*e.tuck);
        float upper=mouthY-1.73f+round*(6.82f-3.31f*e.smile)-.45f*e.smile-.32f*e.tuck;
        float lower=mouthY-4.53f-11.12f*jaw-.27f*e.tongue+1.31f*e.lower-2.99f*round;
        for(bool top:{true,false})for(float s:{-1.f,1.f}){
            const float incisor[]={8.74f,7.43f,6.47f,5.15f,4.27f};
            const float small[]={5.87f,6.24f,6.52f,5.73f,4.87f};
            float edgeShift[]={.0f,.756f,.17f,.836f,1.14f};
            float start=0;
            for(int k=0;k<5;k++){
                float width=top?incisor[k]:small[k];
                float dir=top?1:-1;
                float base=(top?upper:lower)+dir*(edgeShift[k]+.241f*s*sinf(k*5.4f+.58f));
                // Contacts stay tight above a small rounded embrasure. The
                // distal edge curves away first on the lateral incisors.
                float individuality=sinf(1.67f*int(who)+2.99f*k+s*1.823f+.582f*dir);
                float wear=elder?.53f:man?.82f:kid?1.1f:1;
                float slender=(k==1?.14f:k==2?.06f:0)+(top?.045f:0);
                g.patch(highDetail?26:15,highDetail?24:12,[&](float u,float v){
                    float t=highDetail?.26f*v+.74f*v*v:v;
                    float angle=u*2-1;
                    float corner=powf(fabsf(angle),5.2f);
                    float roundoff=.071f*sq(1-t)+.014f*t;
                    float edgeRoll=1-ss(0,.109f,t);
                    if constexpr(highDetail)roundoff+=corner*(.074f+.117f*u+slender)*edgeRoll*wear;
                    float x=s*(start+width*u-angle*roundoff);
                    float edge=.061f+.43f*corner+.094f*angle+(k==2?.64f*sq(angle):.109f*sq(angle));
                    if constexpr(highDetail)edge+=wear*(.091f+slender+.071f*angle)*corner;
                    if constexpr(highDetail)edge+=.083f*individuality*angle+.031f*sinf(6.38f*angle+2.4f*individuality);
                    float y=base+dir*(edge+(top?9.1f:7.51f)*t+.35f*sq(x/21));
                    float z=(top?78.56f:75.4f-2.43f*jaw)-.022f*x*x;
                    z-=.241f*corner+.446f*sq(angle)+.536f*sq((t-.36f)*2);
                    z+=.127f*angle*s*sinf(2.31f*k+.75f)-.073f*sq(sinf(4*angle+1.66f*t));
                    if constexpr(highDetail)z-=.137f*sq(edgeRoll)+.11f*powf(fabsf(angle),10.f);
                    if constexpr(highDetail)z+=.029f*sinf(8.41f*u+individuality)*ss(.5f,0,t);
                    z-=top?1.53f*t*t:(3.01f+1.67f*jaw)*t;
                    auto gap=lips(x);
                    float lip=top?gap.top-y:y-gap.low;
                    float light=(.793f+.245f*ss(-1,3.68f,lip))*(1-(.546f-.394f*e.smile)*round);
                    light*=(1-.032f*corner-.056f*sq(angle))*(1-.77f*sq(x/32));
                    V enamel=rgb(top?0xf7e9d9:0xbfa89d);
                    if constexpr(highDetail){
                        enamel*=1-.018f*k+.016f*individuality;
                        enamel*=V{1,.992f,.98f}*(1-.047f*edgeRoll);
                        enamel=mix(enamel,enamel*V{.94f,1.f,1.096f},edgeRoll);
                    }else enamel*=1-.018f*k;
                    enamel=mix(enamel,rgb(0xa1685d),ss(.66f,.91f,t));
                    return Vertex(V{x,y,z},Paint(enamel*light,ENAMEL,.38f),Q{u,t,0,0});
                },false,dir*s);
                start+=width;
            }
        }
        float th=sat(e.th)*(1-sat(e.close))*(1-sat(e.tuck));
        float tongue=sat(e.tongue);
        float tip=mix(mouthY-6.08f-10.52f*jaw+3.96f*tongue-1.93f*round,upper-1.65f,th);
        // A flattened tip brushes the upper incisors on TH. An alveolar
        // lifts the dorsum behind them. Keep the centre furrow in the mesh.
        g.patch(44,20,[&](float u,float t){
            float az=u*tau,phi=(t-.5f)*pi;
            float x=(15.37f-2.62f*th)*sinf(az)*cosf(phi);
            float front=cosf(az)*cosf(phi);
            float z=64.26f+front*(9.74f+2.43f*tongue+6.87f*th-2.52f*round);
            float y=mix(mouthY-7.33f-9.21f*jaw,tip,ss(-.81f,.97f,front));
            float flatten=ss(.26f,1,front)*th;
            y+=sinf(phi)*(4.92f-2.92f*flatten)-.54f*bell(x/1.42f)*ss(-.2f,.55f,t);
            float tint=(.28f+.72f*ss(.24f,1,front))*(1-.296f*round);
            return Vertex(V{x,y,z},Paint(rgb(0xc35d5e)*tint,LIP,.49f),Q{u*63,t*41,-6,tint});
        },true);
    }
    void ears(Mesh& g)const{
        for(float s:{-1.f,1.f}){
            Frame base=Frame{{s*(elder?83.5f:man?81.4f:76.2f),-11.3f,-3.4f}}.turn(Y,s*.719f).turn(Z,-s*.184f);
            base.x*=man?1.172f:1.086f;base.y*=man?1.248f:1.135f;
            Scope ear(g,base);
            // One continuous pinna. The helix folds back over a recessed
            // channel. A Y-shaped ridge divides the concha from the outer
            // rim and dissolves into the soft tissue below the tragus.
            g.patch(88,86,[&](float u,float v){
                float angle=u*tau,latitude=v*pi;
                float radius=sinf(latitude),side=cosf(latitude);
                float x=radius*sinf(angle),y=radius*cosf(angle);
                float warp=1+.198f*y-.081f*bell((y+.525f)/.355f);
                float lobe=bell((x+.044f)/.548f,(y+.73f)/.368f);
                float px=(man?13.94f:12.61f)*(x*warp+.063f*y-.086f*sq(y)-.079f);
                float py=(man?22.72f:20.61f)*y+.87f*x;
                float rim=bell((radius-.819f)/.143f)*ss(-.87f,-.45f,y)*ss(-.91f,-.57f,x);
                float bowl=bell((x+.061f)/.421f,(y+.056f)/.431f);
                float meatus=bell((x+.247f)/.169f,(y+.165f)/.179f);
                float line=x-.335f+.313f*sq(y*1.89f+.65f);
                float ridge=bell(line/.168f,(y+.175f)/.441f);
                float limb=bell((x-.26f-.106f*y)/.147f,(y-.32f)/.267f);
                float fork=bell((y-.314f+.413f*x)/.079f,(x-.029f)/.237f);
                float tragus=bell((x+.459f)/.231f,(y+.193f)/.165f);
                float root=bell((y-.071f+.36f*x)/.091f,(x+.316f)/.347f);
                float lip=bell((x-.012f)/.193f,(y+.422f)/.111f);
                float skin=ss(-.012f,.374f,side);
                float form=4.91f*side+skin*(3.15f*rim-3.14f*bowl-2.176f*meatus+
                     2.32f*ridge+1.73f*limb+1.03f*fork+1.73f*root+2.61f*tragus+1.54f*lip+1.53f*lobe);
                V pos={s*px,py,form-1.84f*x-.87f*y};
                V tint=complexion*V{1.02f,.909f,.885f};
                tint*=1-skin*(V{.234f,.373f,.339f}*bowl+V{.321f,.421f,.411f}*meatus);
                tint*=1+.081f*rim+.045f*(ridge+tragus)+.024f*lip;
                float thin=ss(.31f,.781f,radius)*(.79f-.51f*lobe);
                V normal=v==0?unit(V{.15f*s,.044f,1}):v==1?-Z:V{};
                return Vertex(pos,Paint(tint,SKIN,.585f),Q{px,py,-.81f,thin},normal);
            },true,s);
        }
    }
    void whiskers(Mesh& g)const{
        Dice rng{0xb640a};
        for(int j=0;j<12300;j++){
            float angle=rng.range(-1.61f,1.61f),y=rng.range(-112,-13);
            float x=width(y)*sinf(angle);
            float coverage=grey(fabsf(x),y);
            if(rng()>coverage)continue;
            bool moustache=y>-67&&fabsf(x)<35;
            V surface=skin(angle,y,false,y>mouthY).p.xyz;
            V n=unit(V{sinf(angle),-.83f*ss(-77,-108,y),cosf(angle)});
            V T=unit(cross(Y,n)),up=cross(n,T);
            float lean=(x<0?-1.f:1.f)*(moustache?.76f:-.17f);
            V dir=unit(n*.65f-up*.84f+T*(lean+rng.range(-.28f,.28f)));
            float length=rng.range(3.67f,6.86f)*(moustache?.83f:1.f);
            float r=rng.range(.247f,.539f);
            float v=rng();
            V tint=mix(rgb(0x534d48),rgb(0xaaa7a1),sat(.07f+v*.87f));
            float offset=rng()*tau;
            g.tube(4,3,[&](float t){
                float a=offset+t*4.47f;
                V curl=T*.53f*sinf(a)+n*.43f*cosf(a);
                return four(surface+dir*(length*t-.63f)+curl,r*(1-.783f*t*t));
            },Paint(tint,BEARD,.83f),T);
        }
    }
    void beard(Mesh& g)const{
        if(!man)return;
        if(elder){whiskers(g);return;}
        Dice random{991};
        for(int j=0;j<12610;j++){
            float angle=random.range(-1.65f,1.65f),y=random.range(-112.7f,-17.f);
            float x=width(y)*sinf(angle),a=fabsf(x);
            float fullness=ss(-62,-82,y-.39f*a)*ss(-34,-59,y)+ss(49,73,a)*ss(-18,-47,y);
            float lip=ss(29,16,a)*bell((y+57.2f+2.6f*sq(x/22))/4.7f);
            if(random()>std::max(fullness,.84f*lip))continue;
            // Fixed follicles are essential during speech. Choosing the
            // next random seed from the width of the animated mouth would
            // re-roll the whole cheek at each change of viseme.
            if(y>-79&&y<-57&&a<28.7f&&lip<.1f)continue;
            auto lipShape=lips(x);
            float philtrum=ss(-53.4f,-57.25f,y)*ss(-63.8f,-60.59f,y);
            float clearance=y>-81&&y<-55?std::max(.842f*philtrum,ss(.974f,1.147f,lipShape.q)):1;
            V p=skin(angle,y,false,y>mouthY).p.xyz;
            V n=unit(V{sinf(angle),-.45f*ss(-77,-108,y),cosf(angle)});
            float v=random.range(.2f,1.15f);
            V d=unit(n*.54f-Y*(.77f+.41f*v)+X*((x>0?1:-1)*lip+.3f*random.sym()));
            V mid=p+(.29f-1.87f*(1-clearance))*n;
            float span=1.42f*random.range(.53f,1.343f);
            g.tube(1,3,[&](float t){return four(mid+d*(span*(t-.48f)),(.126f-.083f*t)*v);},
                Paint(baseBeard()*random.range(.62f,1.42f),BEARD,.72f));
        }
    }
    V baseBeard()const{return rgb(0x463028);}
    void build(Mesh& g)const{shell(g);ears(g);eyes(g);oral(g);beard(g);}
};
} // namespace jf
