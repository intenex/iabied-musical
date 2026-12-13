#pragma once
#include "fitting.hpp"
#include "camera.hpp"
#include "manners.hpp"

namespace jf::studio {
constexpr int first=150,second=480,frames=660;
inline int view(int f){return f<first?0:f<second?1:2;}
inline float turntable(float u){
    // Integrate a smooth angular velocity ramp at both ends. Most of
    // the turn runs at constant speed so the profile reads clearly.
    float margin=.118f,t=std::min(u,1-u);
    float k=sat(t/margin);
    float value=(t>=margin?t-.5f*margin:margin*k*k*k*(1-.5f*k))/(1-margin);
    return u>.5f?1-value:value;
}
inline Frame about(V pivot,Frame axes){
    axes.o=pivot-axes.dir(pivot);
    return axes;
}
inline void carry(Pose& p,Frame r,int lo,int hi){
    for(int j=lo;j<=hi;j++)p.bone[j]=r*p.bone[j];
    for(int i=0;i<2;i++)if(lo<=(i?WRIST_R:WRIST_L)&&hi>=(i?WRIST_R:WRIST_L))
        for(auto& digit:p.finger[i])for(auto& pt:digit)pt.xyz=r.at(pt.xyz);
}
inline void cyclorama(Mesh& g,Role actor,const Pose& p){
    bool gold=actor==FELIX||actor==ADA;
    V dark=rgb(gold?0x171a29:0x0e1c2c),halo=rgb(gold?0x4f3738:0x2b4a5e);
    // A seamless paper sweep. Use two directions at the bend, then space
    // the central samples more finely under the soles of the shoes.
    auto tint=[&](V pos){
        float focus=bell((pos.x-(gold?306:-339))/1140,(pos.y-1233)/1312);
        float behind=ss(740,-620,pos.z);
        V col=mix(dark,halo,.233f+focus*.71f);
        col+=rgb(gold?0x231417:0x141d27)*bell((pos.x+(gold?589:-548))/621,(pos.y-637)/1477);
        float f=ss(842,131,pos.y)*ss(-1134,144,pos.z);
        col=mix(col,rgb(gold?0x534449:0x454857),f*.682f);
        col*=.811f+.189f*behind;
        float shade=.304f*bell(pos.x/414,pos.z/327);
        for(auto j:{FOOT_L,FOOT_R}){
            V d=p.bone[j].local(pos);
            float k=ankleHeight(actor)/78.1f;
            float capsule=std::max(0.f,fabsf(d.z-44*k)-54*k);
            float q=sq(d.x/(56*k))+sq(capsule/(49*k));
            shade+=.44f*expf(-q*.316f)+.957f*expf(-q*q*.341f);
        }
        return col*expf(-shade);
    };
    g.patch(198,148,[&](float u,float t){
        float x=u*2-1;
        V v{666*x+10452*x*x*x,0,0},n=Y;
        if(t<=.5f){
            float a=1-t*4;
            v.z=377*a+(a>0?4760:569)*a*a*a;
        }else if(t<=.75f){
            float a=(t-.5f)*tau;
            v.y=800*(1-cosf(a));
            v.z=-946-800*sinf(a);
            n={0,cosf(a),sinf(a)};
        }else{
            v.y=800+(t-.75f)*27900;
            v.z=-1746;
            n=Z;
        }
        return Vertex(v,Paint(tint(v),MATTE,.948f),{},n);
    });
}

struct Study {
    Role id;
    Pose neutral;
    bool him,kid,old;
    float sign,scale;
    explicit Study(Role who):id(who),neutral(fitting(id,true)),him(id==FELIX),
        kid(id==ADA),old(id==OKAFOR),sign(him||old?-1.f:1.f),scale(kid?.748f:old?.995f:him?1.014f:1.f){}
    Pose act(int frame)const{
        int mode=view(frame);
        float t=frame/30.f;
        float phase=mode==0?t/5.f:mode==1?(t-5)/11.f:(t-16)/6.f;
        float breath=sinf(t*1.618f+.204f*sign)+.292f*sinf(t*2.94f+.522f);
        Pose p=neutral;
        // A quiet asymmetry at rest, then a small transfer of weight.
        auto pivot=p.bone[HIPS].o;
        float bank=sign*(.021f+.017f*sinf(t*.661f));
        float sway=(mode==0?-.058f:mode==2?.064f:.014f)*sign+.019f*sinf(t*.62f);
        Frame lean=Frame{}.turn(Y,sway).turn(X,.013f-.012f*breath).turn(Z,bank);
        carry(p,about(pivot,lean),SPINE,WRIST_R);
        V chest=p.bone[CHEST].o;
        carry(p,about(chest,Frame{}.turn(X,-.006f*breath).turn(Y,.012f*cosf(t))),CHEST,WRIST_R);
        for(int j=0;j<2;j++){
            float s=j?-1:1;
            auto a=j?UPPER_R:UPPER_L;
            float close=him?-.064f:.031f;
            Frame drop=Frame{}.turn(X,-.043f-.044f*s-.029f*sinf(t*1.214f+s))
                .turn(Z,-s*(.064f+close+.018f*breath));
            carry(p,about(p.bone[a].o,drop),a,a+2);
            Gesture hand(p,j);
            Frame bend=hand.wrist.turn(Y,.022f*sinf(t*1.46f+s)-s*.042f)
                                   .turn(X,.048f+.033f*sinf(t*1.132f));
            hand.move(bend);
        }
        auto& head=p.bone[HEAD];
        auto& e=p.e;
        e={};
        float yaw=0,pitch=.022f,tilt=0,az=0,refocus=0;
        auto blink=[&](float at,float intensity=1.f,float speed=1.f){
            float q=(t-at)*speed;
            e.blink=std::max(e.blink,intensity*bump(-.098f,-.012f,.011f,.142f,q));
        };
        if(mode==0){
            // Hear something, find the speaker with the eyes first, then let
            // recognition catch up. Leave an asymmetrical beat before the grin.
            float find=ss(.958f,1.735f,t),up=ss(1.211f,1.771f,t);
            float recognize=ss(1.991f,2.682f,t);
            float memory=bump(2.392f,3.68f,4.044f,5.146f,t);
            float arch=bump(.884f,1.274f,1.813f,2.524f,t);
            yaw=sign*(mix(.369f,-.153f,find)+.037f*memory);
            pitch=.19f-.276f*up+.084f*recognize-.04f*memory;
            tilt=sign*(.034f-.141f*recognize+.041f*memory);
            e.inner=.304f+.359f*arch-.18f*memory;
            e.outer=.14f*arch-.038f*memory;
            e.knit=.386f*(1-find);
            e.arch=sign*(.33f*arch+.138f*recognize);
            e.wide=.303f*arch;
            e.squint=.118f+.232f*memory;
            e.jaw=.036f+.138f*arch+.091f*recognize+(him?.28f:.117f)*memory;
            e.cheek=recognize*.237f+.308f*memory;
            e.smile=(old?.21f:.317f)*recognize+(him?.434f:.29f)*memory;
            e.wry=sign*(.11f*bump(1.86f,2.243f,2.892f,3.282f,t)+.046f*memory);
            e.frown=.245f*(1-find);
            e.close=.721f*(1-up);
            e.droop=kid?.43f:.11f*(1-find);
            refocus=ss(.876f,.979f,t);
            e.gazeX=sign*(.099f+.037f*ss(.432f,.489f,t));
            e.gazeY=-.177f+.173f*ss(.843f,.93f,t);
            blink(.976f);blink(3.324f,.78f,1.147f);
        }else if(mode==1){
            az=sign*(.08f+tau*turntable(phase));
            yaw=sign*(-.073f+.067f*sinf(t*.832f));
            tilt=sign*(-.038f+.025f*breath);
            pitch=.019f-.028f*breath;
            float soft=.5f+.5f*cosf(t*1.17f);
            e.smile=(old?.108f:.207f)+.11f*soft;e.cheek=.171f;
            e.jaw=.078f+.022f*breath;
            e.inner=.174f+.118f*soft;
            e.arch=sign*.123f;
            e.gazeX=-.053f*sinf(t*.713f)+sign*.047f;
            e.gazeY=.048f+.027f*breath;
            blink(6.04f);blink(10.48f);blink(13.98f);
        }else{
            float u=t-16;
            float wait=bump(.62f,1.491f,2.382f,3.242f,u);
            float rise=ss(2.002f,3.188f,u);
            float release=bump(3.12f,3.64f,4.62f,5.954f,u);
            float laugh=bump(3.512f,4.024f,4.239f,4.776f,u);
            yaw=-sign*(.884f-.237f*wait-.726f*rise+.062f*release);
            pitch=.018f+.141f*wait-.094f*release+.039f*sinf(t*1.427f);
            tilt=sign*(.083f*wait-.107f*rise+.096f*release);
            e.gazeX=-.058f*sign;
            e.gazeY=.036f-.225f*wait;
            refocus=ss(1.997f,2.161f,u);
            e.blink=0;
            blink(16.829f,.785f);blink(18.125f,1,.825f);
            blink(20.118f,him?.947f:.692f,.769f);
            e.inner=.224f+.43f*wait-.154f*release;
            e.knit=.211f+.372f*wait-.181f*rise;
            e.outer=.216f*wait+.134f*release;
            e.arch=-sign*(.134f+.442f*rise-.291f*release);
            e.droop=.158f*wait;
            e.frown=.311f*(1-rise);
            e.pout=.217f*wait;
            e.jaw=.106f*(1-rise)+.14f*rise+.193f*release+(him?.282f:.084f)*laugh;
            e.smile=.38f*rise+(old?.117f:.323f)*release+.14f*laugh;
            e.wry=-sign*(.118f*rise-.041f*release);
            e.cheek=.21f*rise+.425f*release;
            e.squint=.179f*wait+.23f*release+.148f*laugh;
            e.close=wait*.863f;
        }
        if(kid){
            e.droop+=.094f;
            if(mode==0){
                blink(1.502f,.9f,.61f);
                pitch+=.096f-.23f*ss(1.318f,2.018f,t);
                e.gazeY+=.116f*ss(1.837f,2.016f,t);
            }
            if(mode==2){
                blink(17.644f,1,.458f);
                tilt-=.187f*bump(16.243f,17.453f,17.894f,18.886f,t);
            }
        }else if(him){
            float smiling=ss(.135f,.651f,e.smile);
            e.squint+=.106f+.294f*smiling;
            e.droop+=.079f;
            e.cheek+=.108f*smiling;
            e.wry-=.082f*smiling;
        }else if(old){
            // Give him the little half-nod he offers the children.
            float nod=bump(1.873f,2.248f,2.321f,2.892f,t)+bump(18.522f,18.924f,19.01f,19.819f,t);
            e.blink=std::max(e.blink,.478f*nod);
            e.smile*=.721f;
            e.droop+=.18f;
            pitch+=.159f*nod;
            yaw*=.782f;
        }
        // Translate no joints through the neck seam. Distribute the
        // turn and tilt over the two actual cervical joints.
        yaw-=sway*.78f;
        pitch+=.008f*breath;
        Frame neck=Frame{}.turn(Y,.32f*yaw).turn(X,.31f*pitch).turn(Z,.33f*tilt);
        carry(p,about(p.bone[NECK].o,neck),NECK,HEAD);
        head=head.turn(Y,.68f*yaw).turn(X,.69f*pitch).turn(Z,.67f*tilt);
        if(mode!=1){
            V local={dot(head.x,Z),dot(head.y,Z),dot(head.z,Z)};
            float dx=.031f*(ss(2.52f,2.57f,t)-ss(3.624f,3.69f,t))-.023f*(ss(19.11f,19.16f,t)-ss(20.4f,20.47f,t));
            e.gazeX=mix(e.gazeX,.731f*atan2f(local.x,local.z)+dx,refocus);
            e.gazeY=mix(e.gazeY,.91f*asinf(std::clamp(local.y,-1.f,1.f))-.003f,refocus);
            e.gazeX=std::clamp(e.gazeX,-.343f,.343f);
            e.gazeY=std::clamp(e.gazeY,-.349f,.29f);
            p.convergence=.69f;
        }
        p.pupil=him?.608f:.579f;
        p.moisture=.376f;
        p.fringe=V{.85f*sinf(t*3.04f),.51f*breath,.61f*cosf(t*2.41f)};
        p.knot=p.fringe*.76f;
        p.tail[0]=V{2.3f*breath,0,2.8f*cosf(t*1.36f)};
        p.tail[1]=V{-1.58f*breath,0,2.41f*cosf(t*1.56f+.44f)};
        if(mode!=1)manners(p,id,t);
        if(az!=0)carry(p,Frame{}.turn(Y,az),HIPS,FOOT_R);
        return p;
    }

    enum Panel{SINGLE,FIGURE,BUST};
    Lens cover(const Pose& p,int frame,Panel panel,float aspect)const{
        int mode=view(frame);
        bool tall=aspect<.9f;
        float f=mode==0?frame/float(first-1):mode==1?(frame-first)/float(second-first-1):(frame-second)/float(frames-second-1);
        Lens lens;
        if(panel==FIGURE){
            float h=1792*scale;
            lens.target={0,h*.451f,0};
            lens.eye=lens.target+V{0,346*scale,3918*scale};
            lens.width=std::max(934.f*scale,h*aspect);
            lens.focus=len(lens.eye-lens.target)-64;
            lens.aperture=5.21f;
            return lens;
        }
        auto skull=p.skull(id);
        V center=skull.at({0,0,mode==1?4.f:39.f});
        float u=smooth(f);
        float h;
        if(mode==0)h=tall?mix(658.f,516.f,u):mix(538.f,372.f,u);
        else if(mode==1)h=id==JUNE?584.f:556.f;
        else h=tall?mix(451.f,664.f,u):mix(286.f,417.f,u);
        h*=kid?(tall?1.07f:1.177f):1;
        if(mode==2&&him)h+=48*(1-u);
        float offset=mode==0?-sign*mix(.124f,.019f,u):mode==1?0:sign*mix(.107f,.031f,u);
        if(tall)offset*=kid?.443f:.746f;
        float y=mode==1?63:mode==2?mix(21.f,29.f,u):mix(61.f,32.f,u);
        if(him&&mode==2)y+=14*(1-u);
        if(kid)y+=27;
        if(id==JUNE)y-=mode==1?22:mode==0?31*(1-u):2;
        if(tall)y+=kid?21:33;
        lens.width=h*aspect;
        lens.target=center+V{-offset*lens.width,-y,0};
        float distance=mode==1?1270:mode==0?mix(1290.f,918.f,u):mix(839.f,1014.f,u);
        lens.eye=V{center.x,center.y+8,distance+center.z};
        V near=skull.at({0,1,68});
        float along=dot(unit(lens.eye-lens.target),lens.eye-near);
        float side=ss(.281f,.712f,fabsf(skull.z.x));
        if(panel==BUST){
            along=len(lens.eye-lens.target)-93;
            side=0;
        }
        lens.focus=along-side*21;
        lens.aperture=panel==BUST?2.1f:(mode==2?6.34f:5.29f);
        return lens;
    }
    Light lights(const Lens& lens,int frame,Panel panel)const{
        Light l;
        bool full=panel==FIGURE;
        float phase=sat((frame-second)/float(frames-second));
        auto r=lens.frame();
        l.center=lens.target;
        l.span=full?1420:std::clamp(lens.width*.817f,337.f,962.f);
        float s=sign;
        if(view(frame)==2)s=-s;
        l.key=unit(r.dir(V{s*(.84f-.09f*phase),.796f,.921f}));
        l.rim=unit(r.dir(V{-s*.954f,.452f,-.577f}));
        l.keyRGB=V{2.08f,1.632f,1.331f};
        l.skyRGB=V{.312f,.338f,.512f};
        l.rimRGB=V{.412f,.747f,1.551f};
        if(view(frame)==2){
            l.rimRGB=V{1.72f,.978f,.456f};
            l.keyRGB=V{1.72f,1.494f,1.52f};
        }
        l.exposure=full?.736f:.661f;
        return l;
    }
};
} // namespace jf::studio
