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
    float eyeX,eyeR,mouthY;
    V complexion,vermilion,brow;
    Head(Role id,Expression expr={}):who(id),e(expr),man(id==FELIX||id==OKAFOR),elder(id==OKAFOR),kid(id==ADA){
        eyeX=elder?33.9f:man?32.1f:kid?33.5f:32.6f;
        eyeR=kid?21.73f:elder?18.85f:man?18.94f:19.26f;
        mouthY=elder?-67.2f:man?-65:kid?-57.1f:-61.72f;
        complexion=rgb(elder?0x734b3a:man?0xb77f5e:kid?0xbd835e:0xc59477);
        vermilion=rgb(elder?0x653430:man?0x9e5d4d:kid?0xb57262:0xb96059);
        brow=rgb(elder?0x6b6867:man?0x37211c:0x4e2c25);
    }
    float width(float y)const{
        static constexpr P w[]={{-113,0},{-111.5f,11},{-109,17.5},{-104,25.75},{-98,33.4},{-88,44.64},{-78,53.25},
        {-62,63.85},{-41,72.32},{-25,75.63},{-7,76.8},{12,76.5},{36,77},{60,73},{78,63},{92,46},{102,28},{107,12},{108,0}};
        return profile(w,y)+(man?4.62f:0.f)*ss(-113,-98,y)*ss(21,-62,y)
            +(kid?5.61f:0.f)*ss(-104,-64,y)*ss(12,-35,y)+(elder?9.35f:0.f)*ss(-113,-87,y)*ss(106,77,y);
    }
    float front(float y)const{
        static constexpr P z[]={{-113,51},{-111,60.5},{-107,65.55},{-100,69.98},{-94,71.7},{-87,72.98},{-80,74.37},
            {-72,77.5},{-64,78.4},{-52,79.5},{-39,80.4},{-25,80},{-12,78},{4,76.5},{18,79},{30,80},{62,74},{84,60},{99,40},{107,15},{108,0}};
        return profile(z,y)+(man?1.82f:0.f)*ss(-42,-91,y);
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
        return profile(line,t)+e.outer*(4+3*t)+10.4f*e.inner*inner
            -e.knit*(2.15f+6.14f*inner)+e.arch*s*(.7f+1.65f*t)+s*.47f+(man?4.96f-5.26f*t:0.f);
    }
    // A single surface from the glabella through tip, alae and columella.
    // Nostril colour follows the curved undercut at the base of each ala.
    float nose(float x,float y)const{
        float a=fabsf(x);
        float w=elder?1.38f:man?1.154f:1.035f;
        float k=kid?.63f:elder?.91f:man?.974f:.826f;
        float tip=kid?-32.12f:man?-38.12f:-36.46f;
        float v=y-tip;
        float bridge=7.67f*bell(a/(9.7f*w), (y+21)/24.85f)+2.1f*bell(a/12,(y-3)/17);
        float bulb=(man?16.46f:14.82f)*bell(a/(11.23f*w),v/10.78f)+2.33f*bell(a/(7.73f*w),(v+.63f)/8.12f);
        float wing=9.97f*bell((a-11.46f*w)/(5.36f*w),(v+2.67f)/6.28f);
        float septum=4.91f*bell(a/3.83f,(v+9.15f)/3.65f);
        float slit=bell((a-8.19f*w)/3.62f,(v+7.04f-.255f*(a-8))/1.59f);
        float crease=bell((a-16.44f*w+.075f*v)/1.86f,(v+3.02f)/6.2f);
        return (bridge+bulb+wing+septum-2.54f*slit-1.63f*crease)*k*ss(-16,-4,v);
    }
    float contour(float x,float y,float c)const{
        float a=fabsf(x),s=x<0?-1.f:1.f;
        float z=mix(back(y),front(y),.5f+.5f*c);
        if(c<=0)return z;
        float dx=a-eyeX;
        float rise=browHeight(a,s);
        float roll=ss(-109,-92,y)*ss(97,60,y)*ss(.04,.55,c);
        z+=roll*((kid?9.15f:6.93f)*bell((a-43)/25,(y+24-5*e.cheek)/22)
            +2.7f*e.cheek*bell((a-40)/18,(y+24)/14)
            -(man?5.8f:5.2f)*bell(dx/24,(y-4)/17)+2.3f*bell((a-39)/34,(y-2)/28)
            +(man?4.2f:2.5f)*bell(dx/27,(y-rise+1)/9)
            -1.63f*bell((a-64)/16,(y-6)/20)
            +3.16f*bell(a/30,(y-mouthY-3)/24)
            -(1.47f*e.smile+.36f)*bell((a-22-.52f*(-y-47))/4.3f,(y+53)/14)
            +2.26f*bell((a-34)/22,(y+56)/24)
            -.7f*bell(a/18,(y-mouthY+14)/4.42f)
            +2.26f*bell(a/19,(y+97)/11)
            -.76f*bell(a/2.6f,(y-mouthY-9)/5)
            +.7f*bell((a-4.3f)/2,(y-mouthY-9)/5.8f)
            +nose(x,y));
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
        float bell=powf(sat(1-q*q),man?.639f:.602f);
        float tilt=(man?.29f:1.52f)*std::clamp(q,-1.f,1.f);
        float mid=ss(1.5f,.7f,d)*(tilt+e.gazeY*9.8f-.5f+e.cheek*.82f);
        float b=sat(e.blink);
        float shut=mid-3.42f*bell;
        float top=mid+bell*((kid?11.98f:man?10.39f:10.87f)+3.63f*e.wide+8*std::min(0.f,e.gazeY)-3.45f*e.droop-2.9f*e.squint+1.42f*q+.39f*s*e.arch);
        float low=mid+bell*((kid?-8.92f:man?-7.74f:-7.39f)+2.86f*e.squint+1.72f*e.cheek-.66f*q);
        if(elder){
            top-=bell*(1.47f+.59f*q);
            low+=bell*(.496f-.34f*q);
        }
        return {q,d,bell,mix(top,shut,b),mix(low,shut,b)};
    }
    float cornea(float x,float y)const{
        float dx=fabsf(x)-eyeX;
        // Tangent plane slopes back towards the temples. The corneal bulge
        // stays continuous under both lids even in the closed-eye pose.
        return 71.55f-.407f*dx-29.54f+root(29.54f*29.54f-dx*dx*.864f-y*y*.98f);
    }
    float lid(float x,float y,float z,float edge,bool upper,Eye o)const{
        float distance=fabsf(y-edge);
        float lateral=ss(1.26f,.99f,o.d);
        float sphere=cornea(x,y);
        float blend=ss(upper?12.f:10.f,0.f,distance)*lateral;
        float crease=upper?.81f*bell((distance-4.98f)/1.59f)*(1-.88f*e.blink):.31f*bell((distance-4.7f)/1.3f);
        float volume=(upper?1.14f:.83f)+(upper?1.05f:.63f)*bell((distance-1.75f)/1.75f);
        return mix(z,sphere+volume,blend)-crease*lateral;
    }
    float mouthWidth()const{
        return (kid?21.34f:elder?28.79f:man?26.1f:22.4f)+6.19f*e.smile+2.02f*e.stretch-5.62f*e.pucker-2.67f*e.funnel;
    }
    struct Mouth {float q,in,top,low;};
    Mouth lips(float x)const{
        float w=mouthWidth(),k=(x-2*e.side)/w;
        float q=fabsf(k);
        float tip=smile(x<0?-1.f:1.f);
        float arc=powf(sat(1-q*q),.71f+.61f*e.pucker+.21f*e.funnel);
        float aperture=(.07f+e.jaw*17.6f+e.lift*3.36f+e.lower*2.5f+e.funnel*3.15f+e.pucker*2.7f+e.smile*3.18f)
            *(1-ss(.16f,.88f,e.close))*(1-.68f*e.tuck);
        float line=(mouthY-.35f*bell(q/.26f)+.12f*bell((q-.37f)/.24f)
            +ss(.24f,1.1f,q)*(10.95f*tip-5.76f*e.frown-1.02f*e.jaw)
            -e.jaw*1.2f+e.pout*1.6f+e.tuck*1.15f);
        float top=line+(.25f*aperture+e.lift*1.62f+e.smile*2.76f)*arc;
        return {q,arc,top,top-aperture*arc};
    }
    V faceColor(float x,float y,float c)const{
        float a=fabsf(x),s=x<0?-1:1;
        float cheek=bell((a-43)/24,(y+25)/16);
        float tip=bell(x/17,(y+39)/11);
        float socket=bell((a-eyeX)/25,(y-2)/16);
        float under=bell((a-eyeX)/23,(y+11)/7);
        float shadow=bell((a-eyeX)/23,(y-browHeight(a,s)+6)/8);
        float wing=bell((a-(elder?11.3f:man?9.4f:8.43f))/3.38f,(y+(kid?39.05f:man?45.15f:43.57f)-.255f*(a-8))/1.53f);
        V col=complexion;
        col*=1.f+V{.046f,-.072f,-.041f}*(cheek+.93f*tip);
        col*=1.f-V{.13f,.216f,.19f}*(socket+.43f*shadow+.19f*under);
        col=mix(col,rgb(0x4b1716),wing*.986f);
        col*=1-.095f*bell(x/14,(y+(kid?41:man?47:46))/4);
        if(man){
            float stubble=ss(-58,-76,y-.36f*a)*(1-.63f*bell(x/20,(y+68)/12));
            stubble=std::max(stubble,ss(-33,-61,y)*ss(40,66,a));
            stubble=std::max(stubble,.69f*bell(x/21,(y+59)/6));
            col=mix(col,rgb(elder?0x9c8a79:0x51403b),.32f*stubble);
        }
        if(elder){
            col*=1-.131f*creasePattern(a,y);
            col*=1-.179f*bell((y+14-.0097f*sq(a-eyeX))/1.82f,(a-eyeX)/20);
            col*=1-.106f*bell((a-24+.48f*(y+49)+2.31f*e.smile)/2.61f,(y+58)/17);
            col*=1+V{.02f,.028f,.077f}*under;
        }
        return mix(complexion,col,ss(.05,.46,c));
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
        y+=eyeRamp*edge+oralRamp*(seam-mouthY);
        x=mix(x,xe,eyeRamp);x=mix(x,xm,oralRamp);
        float z=contour(x,y0,c);
        if(oralRamp>0)z=mix(z,plane(x,y0),ss(.4f,.96f,c)*oralRamp);
        V col=faceColor(x,y,c);
        float r=.57f;
        if(eyeRamp>.001f){
            z=lid(x,y,z,edge,upperEye,o);
            // Fade the shadow of the tarsal plate into the bone. The outer
            // corner rises subtly with a smile.
            float arc=ss(1.29f,.92f,o.d);
            col*=1-V{.094f,.156f,.149f}*arc*bell((y-edge-(upperEye?1.6f:-2.23f))/(upperEye?3.47f:2.7f));
            float d=fabsf(y-edge);
            float lid=ss(1.14f,.94f,o.d);
            col*=1-(upperEye?.37f:.085f)*lid*bell(d/1.2f);
            if(upperEye)col*=1-.193f*lid*bell((d-5.24f)/1.33f)*(1-e.blink);
            else col=mix(col,rgb(0xc97563),lid*.26f*bell(d/.75f));
        }
        if(oralRamp>.001f){
            float d=fabsf(y-seam);
            float w=(upperLip?4.33f+1.29f*bell((m.q-.32f)/.27f)-.62f*bell(m.q/.19f):5.66f)
                *(1-.32f*e.press-.15f*e.smile+.16f*e.pucker)*(elder?1.22f:kid?.87f:1);
            float shape=powf(sat(1-m.q*m.q),.84f);
            float lip=ss(w*shape+1.23f,w*shape-.46f,d)*ss(1.1f,.92f,m.q);
            float roll=bell((d-w*.42f)/(w*.86f));
            float corner=bell((m.q-1.f)/.16f,d/2.15f);
            float push=4.f*e.pucker+1.65f*e.funnel;
            z+=push*bell(m.q/.94f,d/10.f);
            z+=shape*((upperLip?3.16f:3.94f)*roll-1.31f*bell(d/1.19f)
                -(upperLip?0.f:3.16f*e.tuck)*bell(d/5));
            z-=1.36f*corner+.86f*e.smile*bell((m.q-1.09f)/.19f,(d-3)/6);
            V shade=vermilion*(upperLip?.953f:1.18f);
            col=mix(col,shade,lip*.96f);
            col*=1.f-.23f*corner-.41f*ss(1.04f,.91f,m.q)*bell(d/.62f);
            r=mix(r,upperLip?.51f:.405f,lip);
        }
        float follow=ss(mouthY,-101,y0)*mix(ss(-.77,.42,c),1.f,ss(-86,-109,y0));
        float shorten=kid?16.17f:elder?0.f:man?4.2f:9.1f;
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
        return Vertex(V{x,y,z},Paint(col,SKIN,r),Q{theta*78,y0,float(who+1),x});
    }
    void shell(Mesh& g)const{
        // Loops are cut at the canthi and the lip seal. Bias the sampling toward
        // creases at the corners, away from the back of the skull.
        constexpr int n=328;
        auto band=[&](float lo,float hi,int count,bool upperEye,bool upperLip){
            return g.patch(n,count,[&](float u,float t){
                float a=u*2-1;
                float theta=a*(1.206f+(pi-1.206f)*sq(sq(a)));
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
            if(e.blink<.999f){
                g.patch(72,26,[&](float u,float t){
                    float q=2.06f*u-1.03f;
                    float x=s*(eyeX+q*eyeR);
                    auto o=orbit(x);
                    float y=mix(o.lower-.87f,o.upper+.87f,t);
                    float z=cornea(x,y)+.33f;
                    float dx=x-s*eyeX,dy=y;
                    float ix=dx-24.68f*e.gazeX+s*1.02f;
                    float iy=dy-22.f*e.gazeY-1.79f;
                    V n=unit(V{dx/28+s*.21f,dy/28,1});
                    float shade=(.17f+.83f*ss(o.upper+1,o.upper-9,y))*(.42f+.58f*ss(o.lower-.5f,o.lower+2.5f,y));
                    return Vertex(V{x,y,z},Paint(0xfcece0,EYE,.24f),
                        Q{ix/(kid?10.64f:man?8.94f:9.22f),iy/(kid?10.42f:man?8.96f:9.34f),shade,q},n);
                },false,s);
            }
            for(bool top:{false,true}){
                Paint liner(top?(man?0x4c2820:0x291619):0x9b5143,top?MATTE:LIP,top?.58f:.35f);
                g.tube(62,9,[&](float t){
                    float q=t*2-1;
                    V p=point(q,top);
                    float radius=(.14f+powf(sinf(t*pi*.999f),.55f)*(top?(man?.58f:1.32f)*(.72f+t):.295f));
                    return four(p+Z*.12f,radius);
                },liner,Y,top?1.04f:.81f);
            }
            // Water line, small caruncle and the outward sweep of the
            // upper lash line. Keep their ends anchored to the canthi.
            if(e.blink<.985f){
                g.tube(49,7,[&](float t){
                    float q=t*1.84f-.938f;
                    V p=point(q,false)+V{0,.27f,.13f};
                    return four(p,(.087f+.122f*sinf(pi*t))*(1-e.blink));
                },Paint(0xbd8c7a,LIP,.27f),Z,.71f);
                auto p=point(-.98f,false);
                g.oval(p+V{s*.59f,.55f,.07f},{1.43f,1.29f*(1-e.blink),.83f},Paint(0xac6859,LIP,.3f),14,9);
            }
            if(!man&&!kid){
                g.tube(24,7,[&](float t){
                    V p=point(.73f+.27f*t,true);
                    p+=V{3.86f*s*t*t,3.26f*t*t,.39f-t*t};
                    return four(p,1.18f*sq(1-t)+.08f);
                },Paint(0x321516,MATTE,.64f));
            }
            Dice rng{uint32_t(s>0?27:72)};
            for(int i=0;i<(man?30:54);i++){
                float q=rng.range(-.74f,.99f);
                V base=point(q,true),d={s*(1.25f+q),.82f+q*.64f-2.21f*e.blink,2.05f};
                float r=(man?.9f:1.89f)*rng.range(.8f,1.24f);
                g.tube(5,4,[&](float t){
                    return four(base+r*t*(d+Y*(t-.55f)),.254f*(1-t*.96f));
                },Paint(0x251616,HAIR,.62f));
            }
            auto path=[&](float t,float off){
                float x=mix(9.21f-1.78f*e.knit,58.93f,t);
                float y=browHeight(x,s)+off;
                return V{s*x,y,plane(x,y)+.5f};
            };
            auto thick=[&](float t){return (kid?2.61f:man?4.19f:2.96f)*root(1-sq(sat(1-t/.113f)))*(1.02f-.12f*t+.09f*sinf(t*5.1f))*powf(ss(1.05f,.61f,t),.61f);};
            g.tube(46,12,[&](float t){return four(path(t,0),thick(t));},Paint(brow,HAIR,.74f),Z,.51f);
            for(int i=0;i<205;i++){
                float u=rng.range(-.036f,.926f),fl=rng.sym(),w=rng.range(.06f,.175f);
                float h=thick(u),r=rng.range(.12f,.24f);
                g.tube(5,4,[&](float t){
                    float q=mix(u,std::min(1.f,u+w),t);
                    float a=mix(fl*.854f-.33f,fl*.72f+.42f,t);
                    V p=path(q,a*thick(q));p.z+=.51f*h*root(1-a*a)+.17f;
                    return four(p,r*(1-.96f*t));
                },Paint(brow*rng.range(.7f,1.32f),HAIR,.74f));
            }
        }
    }
    void oral(Mesh& g)const{
        // Dark buccal cavity, two curved ranks of incisors, and a mobile tongue.
        float w=mouthWidth();
        g.patch(66,12,[&](float u,float t){
            float x=(2*u-1)*(w+2)+2*e.side;
            auto a=lips(x);
            float y=mix(a.low-3,a.top+3,t);
            return Vertex(V{x,y,plane(x,mouthY)-11.2f},Paint(0x321219,MATTE,.95f));
        });
        for(float s:{-1.f,1.f}){
            g.patch(80,8,[&](float u,float t){
                float x=(2*u-1)*(w+.65f)+2*e.side;
                auto a=lips(x);
                float y=s>0?a.top:a.low;
                float z=plane(x,mouthY)+a.in*(.3f+e.pucker*3+e.funnel*1.6f)-.66f;
                float roll=t*t;
                return Vertex(V{x,y+s*(.35f+2.55f*roll),z-13*t},
                    Paint(mix(vermilion*.65f,rgb(0x34121b),ss(.02f,.71f,t)),LIP,.62f));
            },false,s);
        }
        if(lips(e.side*2).top-lips(e.side*2).low<.26f)return;
        for(bool top:{true,false}){
            float round=std::min(1.f,e.pucker+.62f*e.funnel);
            float y0=mouthY+(top?-1.62f+round*6.72f: -5.78f-14.69f*e.jaw*(1-e.tuck*.69f));
            float tooth=top?7.7f:6.1f;
            g.patch(132,10,[&](float u,float t){
                float x=(u*2-1)*23.5f;
                float frac=x/tooth+.5f;
                float edge=powf(fabsf(2.f*(frac-roundf(frac))),7.f);
                float y=y0+(top?1:-1)*(9.25f*t+.36f*edge+.62f*sq(x/17));
                float z=78.62f-.023f*x*x-.3f*edge-.55f*sq((t-.48f)*2)-(top?0.f:2.45f+1.6f*e.jaw);
                V toothCol=mix(rgb(top?0xf1e9df:0xc4ad9b),rgb(0x964c41),ss(.7f,1,t));
                toothCol*=1-.086f*edge-.39f*sq(x/23.5f);
                toothCol*=1-.46f*round;
                return Vertex(V{x,y,z},Paint(toothCol,ENAMEL,.39f));
            },false,top?1:-1);
        }
        float h=mouthY-6.8f-8.f*e.jaw+5.4f*e.tongue+2.3f*e.th;
        g.oval({0,h,68+2*e.tongue+4.8f*e.th},{15,4.5f,7},Paint(0xb45454,LIP,.51f),32,14);
    }
    void ears(Mesh& g)const{
        for(float s:{-1.f,1.f}){
            Scope ear(g,Frame{{s*(elder?84.f:man?79.4f:75.7f),-14,-7}}.turn(Y,s*.75f).turn(Z,-s*.16f));
            g.oval({0,0,0},{man?13.f:11.3f,man?22.f:20.f,6.7f},Paint(complexion*V{1,.92f,.9f},SKIN),40,24);
            g.oval({-.7f*s,2,4.35f},{7,13.6f,2.7f},Paint(complexion*V{.78f,.59f,.58f},SKIN),36,19);
            g.tube(42,10,[&](float t){
                float a=mix(-2.03f,2.69f,t);
                return Q{s*8.85f*sinf(a),16.43f*cosf(a)+1,4,2.2f*ss(0,.08f,t)*ss(1,.84f,t)+.31f};
            },Paint(complexion*V{1.05f,.94f,.92f},SKIN));
            g.curve({Q{-s*2,-10,5,.7f},Q{s*3,-3,6,2.2f},Q{s*1,4,6,1.4f},Q{-s*2,8,5,.2f}},Paint(complexion,SKIN));
            g.oval({-s*5,-5,6},{3,4.6f,2.3f},Paint(complexion,SKIN),20,12);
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
        for(int j=0;j<7800;j++){
            float angle=random.range(-1.65f,1.65f),y=random.range(-112.7f,-17.f);
            float x=width(y)*sinf(angle),a=fabsf(x);
            float fullness=ss(-60,-83,y-.39f*a)*ss(-35,-62,y)+ss(52,75,a)*ss(-18,-47,y);
            float lip=ss(29,14,a)*bell((y+58-3*sq(x/20))/4.2f);
            if(random()>std::max(fullness,.84f*lip))continue;
            if(y>-79&&y<-57&&lips(x).q<1.12f&&lip<.1f)continue;
            V p=skin(angle,y,false,y>mouthY).p.xyz;
            V n=unit(V{sinf(angle),-.45f*ss(-77,-108,y),cosf(angle)});
            float v=random.range(.2f,1.15f);
            V d=unit(n*.54f-Y*(.77f+.41f*v)+X*((x>0?1:-1)*lip+.3f*random.sym()));
            V mid=p+.39f*n;
            float span=1.13f*random.range(.55f,1.42f);
            g.tube(1,3,[&](float t){return four(mid+d*(span*(t-.48f)),(.145f-.089f*t)*v);},
                Paint(baseBeard()*random.range(.62f,1.42f),BEARD,.72f));
        }
    }
    V baseBeard()const{return rgb(0x422e28);}
    void build(Mesh& g)const{shell(g);ears(g);eyes(g);oral(g);beard(g);}
};
} // namespace jf
