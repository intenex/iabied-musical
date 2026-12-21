#pragma once
#include "finger-motion.hpp"

namespace jf {
// Fit the solved hand capsules to the corresponding surface on each prop.
// Distances are in that object's millimetres. The finger order is index,
// middle, ring, little, thumb. Keep all corrections in the same space as
// the object so that a rotating wrist carries the contacts with it.
struct Grip {
    Pose& arm;
    Frame& object;
    int side;
    Frame& wrist;
    Q (&finger)[5][4];
    float amount;
    Grip(Pose& pose,Frame& prop,int hand,V binding,float fade=51)
        :arm(pose),object(prop),side(hand),wrist(arm.bone[hand?WRIST_R:WRIST_L]),
         finger(arm.finger[hand]){
        amount=ss(fade,12,len(object.local(wrist.o)-binding));
    }
    // On an approach the fingers already belong to the moving wrist.
    // Blend the shape in the wrist's frame until the pads seat on the
    // object. A world-space blend stretches the palm at half travel.
    Frame goal{};
    bool approach=false;
    void follow(Frame destination){goal=destination;approach=true;}
    void set(int j,int k,V target){
        Q& q=finger[j][k];
        V end=object.at(target);
        if(approach)end=mix(wrist.at(goal.local(end)),end,ss(.67f,1.f,amount));
        q.xyz=mix(q.xyz,end,amount);
    }
    void bend(int j,V a,V b,V c,V d){
        set(j,0,a);set(j,1,b);set(j,2,c);set(j,3,d);
    }
    void carry(V position,Frame base){
        V at=mix(wrist.o,object.at(position),amount);
        arm.bone[side?ELBOW_R:ELBOW_L].o+=.34f*(at-wrist.o);
        V normal=unit(mix(wrist.y,object.dir(base.y),amount));
        wrist=Frame::look(at,unit(mix(wrist.z,object.dir(base.z),amount)),normal);
    }
    void rim(float radius,float sign){
        if(amount<=0)return;
        // The short metacarpals stay on the tangent of the wall. Contact
        // centres sit a finger radius outside it. The pinky cannot reach
        // as far round the glass as the index.
        float raise=radius>46?-3:0;
        carry({radius+24,50+raise,-sign*69},Frame::look({},sign*Z,X));
        for(int j=0;j<4;j++){
            float y=78.2f-17.47f*j+raise;
            float reach=j==3?.803f:j==1?1.1f:1.f;
            float slant=(1.6f-j)*2.5f;
            for(int k=0;k<4;k++){
                float d=(k==0?1.f:k==1?34.1f:k==2?55.f:71.f)*reach;
                float angle=d/(radius+6);
                float r=radius+finger[j][k].w*1.023f+(k==0?6.65f:k==1?2.02f:.31f);
                set(j,k,{cosf(angle)*r,y+slant*k,sinf(angle)*r*sign});
            }
        }
        float t=radius;
        bend(4,{t+23,75+raise,-57*sign},{t*.722f+6,84+raise,-sign*(t*.81f+15)},
             {t*.21f,91+raise,-sign*(t+10)},{-13,92+raise,-sign*(t+6.8f)});
    }
    void read(){
        if(amount<=0)return;
        // Pinch across the bottom edge. The middle finger supports the
        // back with the index above it. The two short digits fall away
        // from the plane, curling back toward the heel of the palm.
        bend(0,{72,26,-19},{55,55,-15.8f},{39,72,-11.7f},{26,83,-6.96f});
        bend(1,{55,19,-20},{36,50,-12.98f},{21,67,-9.43f},{11,81.4f,-7.13f});
        bend(2,{41.4f,6,-19},{18.3f,29,-23},{2,43,-15},{-7,55.3f,-7.4f});
        bend(3,{32,-10,-16},{11,6,-26},{-1,19,-21},{-7,28,-11});
        bend(4,{109,-28,-12},{94,-17.6f,11.4f},{76,9,16.7f},{61,26,10.35f});
    }
    void breakfast(){
        if(amount<=0)return;
        float sign=side?-1:1;
        // Tip the bread flat in Felix's hand. Keep the corner between
        // the opposing thumb and fingers while he sits down.
        float angle=atan2f(object.z.y,object.y.y);
        Frame tilted=object.turn(X,angle-.292f*ss(.08f,1.14f,fabsf(angle))*angle/fmaxf(.02f,fabsf(angle)));
        V anchor={111,44,sign*11};
        tilted.o=wrist.o-tilted.dir(anchor);
        auto y=unit(mix(object.y,tilted.y,amount));
        auto x=unit(mix(object.x,tilted.x,amount));
        object=Frame::look(mix(object.o,tilted.o,amount),cross(x,y),y);
        carry(anchor,Frame::look({},-X+.216f*Y,Y));
        holdToast(sign);
    }
    void holdToast(float sign){
        for(int j=0;j<4;j++){
            float z=sign*(j*18.35f-17.7f);
            float d=j==3?16.f:j==2?6.f:j==1?-4.f:0.f;
            float pressure=j==0?.49f:j==1?1.06f:j==2?.31f:1.51f;
            bend(j,{49+.62f*d,65.5f,z},{17+d,60.37f-.4f*pressure,z*1.08f},
                   {-4+1.25f*d,53.67f-.78f*pressure,z*1.1f},{-19+1.53f*d,50.91f-pressure,z*1.08f});
        }
        bend(4,{93,27,-sign*11},{80,7,-sign*12},{57,-12.54f,-sign*9},{32,-8.15f,sign*2});
    }
    void crate(){
        if(amount<=0)return;
        float s=side?1:-1;
        V bind=object.local(wrist.o);
        float high=ss(142,196,bind.y);
        for(int j=0;j<5;j++)for(int k=0;k<4;k++){
            auto q=finger[j][k];
            V p=object.local(q.xyz);
            float skin=180.17f+1.026f*q.w;
            if(j==4){
                p.x=mix(s*(skin+13*(1-k/3.f)),p.x,high);
                p.y+=high*(k>0?15.f:6.f);
            }else{
                p.x=s*(skin+(k==0?7.06f:k==1?1.48f:.02f));
                p.y-=1.4f*j;
            }
            set(j,k,p);
        }
        carry({s*201,bind.y,bind.z},Frame::look({},V{0,-.33f,-.944f},X*s));
    }
    static Frame phonePalm(float wrap){
        // Roll the metacarpals together as the phone comes upright.
        V w=mix(V{14,-30,-104},V{-78,-19,-93},wrap);
        return Frame::look(w,rot(Z,Y,-.193f+1.012f*wrap)+(.2f-.186f*wrap)*Y,-Y);
    }
    void phone(float open,float scroll,float wrap,float time,float reset){
        if(amount<=0)return;
        auto pose=phonePalm(wrap);
        follow(object*pose);
        // Three pads balance the phone against the thumb. Sweep them
        // across its back on arcs of fixed length, below the lenses.
        float settle=wrap*sinf(time*3.91f);
        constexpr float advance[]={0,1,-1,-6};
        constexpr float reach[]={31.8f,34.f,31.6f,25.55f};
        constexpr float fan[]={-.175f,-.02f,.11f,.676f};
        float turn=1.123f*wrap;
        V axis=rot(Z,Y,turn),across=rot(X,Y,turn);
        V center={-31.6f*wrap,-16.75f,-42.f-6.75f*wrap};
        for(int j=0;j<4;j++){
            V base=center+across*((j-1.5f)*18.15f)+axis*advance[j];
            // The little finger fans out under the bottom rail. Wait
            // until it has passed the rounded edge before curling up.
            float aim=turn+fan[j]*wrap+.007f*(1-j)*settle;
            if(j==3){
                base.z-=5.1f*ss(.44f,1.f,wrap);
                aim=mix(aim,1.599f,ss(.473f,.914f,wrap))+.132f*bell((wrap-.788f)/.157f)-.022f*wrap;
            }
            V direction=rot(Z,Y,aim);
            V pip=base+direction*reach[j],dip,tip;
            if(j==3){
                float cradle=ss(.84f,.997f,wrap);
                float raise=3.5f+3.13f*cradle,close=4.6f+5.1f*cradle;
                pip.y=-14.1f;
                dip=pip+Y*raise+direction*root(sq(17.1f)-sq(raise));
                tip=dip+Y*close+direction*root(sq(14.7f)-sq(close));
                tip.y-=3.64f*bump(.02f,.15f,.42f,.796f,wrap);
            }else{
                pip.y=-16.1f;
                dip=pip+direction*(j==1?22.67f:20.42f);
                dip.y=-12.21f;
                tip=dip+direction*(j==1?17.8f:16.51f);
                tip.y=j==1?-7.25f:-6.82f;
            }
            bend(j,base,pip,dip,tip);
        }
        // Clear the near edge before the tip sweeps across the glass.
        V tip=mix(V{-48,-.4f,-17},V{-28,19,-25},open);
        tip+=V{-9,6.3f,0}*sinf(pi*open);
        tip+=V{7,-1.36f,17}*scroll+V{.6f,.17f,1.34f}*settle;
        tip+=V{-.93f,5.13f,0}*reset;
        bend(4,mix(V{-25,-24,-77},V{-63,-18,-60},wrap),
            mix(V{-48,-10,-59},V{-61,0,-39},wrap)+Z*(6*scroll),
            mix(V{-49,-2+18*open,-37},V{-47,15,-26},wrap)+V{2,2.1f,12}*scroll,tip);
        if(amount==1)carry(pose.o,pose);
    }
    void kettle(){
        if(amount<=0)return;
        // Curled fist around the top of the arched grip.
        float s=side?-1:1;
        for(int j=0;j<4;j++){
            float x=s*(25.f-16.52f*j),y=260-.0039f*x*x;
            bend(j,{x,y+24,1},{x,y+10,-21},{x,y-11,-19},{x,y-21,-5});
        }
        bend(4,{s*21,284,56},{s*20,271,32},{s*9,250,22},{-s*8,240,13});
    }
    // The fingers approach one edge of the teaspoon together. June
    // closes the pinch from the other side with her thumb, lifts, then
    // rolls the stem against the middle phalanx of the index finger.
    struct Microphone {
        float flat,pivot,arc,answer;
        Microphone(float t,bool encore){
            flat=encore?0:ss(28.727f,28.439f,t);
            float up=encore?1:ss(28.497f,29.109f,t);
            float away=encore?ss(1.41f,2.63f,t):ss(31.596f,32.485f,t);
            pivot=up*(1-.323f*away);
            arc=sinf(pi*pivot);
            // The two free fingers ease off a little after the accent.
            answer=encore?bell((t-1.83f)/.483f):
                .73f*bell((t-29.643f)/.319f)+bell((t-31.186f)/.462f);
        }
        float roll()const{return ss(.225f,.581f,pivot);}
        Frame palm()const{
            // Pass around the handle as a unit. A rotation about its
            // centre alone takes the knuckle through the steel.
            float slide=.29f-23.41f*(1-pivot)+.255f*arc-1.19f*flat+1.1f*sinf(pi*flat);
            return Frame{{slide,25,-36}}.turn(Y,-.944f*pivot).offset({-6,27+3*roll(),-78});
        }
    };
    void spoon(const Microphone& hold){
        if(amount<=0)return;
        auto palm=hold.palm();
        HandShape open;
        if(amount<1)open.read(finger,wrist);
        carry(palm.o,palm);
        // Build the closed hand on the spoon, then carry the curl into
        // the approaching wrist. The index is already flexing as the
        // thumb comes underneath. The two pads meet at the same time.
        Grip seated(arm,object,side,{});
        seated.amount=1;
        seated.spoonPads(hold,palm);
        if(amount<1){
            HandShape closed;
            closed.read(finger,object*palm);
            HandShape::between(open,closed,amount,amount).write(finger,wrist);
        }
    }
    void spoonPads(const Microphone& hold,const Frame& palm){
        // Both ends of each bend belong to the same palm. In particular
        // the nail follows the second knuckle in its own plane even when
        // the handle has turned through 54 degrees.
        float roll=hold.roll(),arch=ss(.676f,.963f,hold.pivot);
        auto curl=[&](V p){return palm.at(p-V{-6,52+3*roll,-114});};
        auto lift=[&](V gripped,V resting){return curl(mix(gripped,resting,hold.flat));};
        // Raise the knuckle line as the handle turns upright. The
        // opposing thumb needs room under the middle finger.
        bend(0,lift(V{21-.6f*arch,53+2.1f*arch,-38},V{21,60,-38}),lift(V{12,31,-14},V{13,39,-14}),
               lift(V{9,11,-18},V{12,24,-26}),lift(V{8,1.2f,-30.6f},V{13,24,-42}));
        // While the spoon is flat, let the three trailing fingers fan
        // out beside the index before they fold around the handle.
        auto trail=[&](V grip,V rest){return lift(grip,rest-X*3.44f);};
        bend(1,trail(V{4-arch,53+3*arch,-36},V{4,61,-36}),trail(V{-5,23,-21.7f},V{-1,38,-14}),
               trail(V{-6,7.85f,-37.3f},V{-2,23,-30}),trail(V{-3,10,-54},V{-2,24,-47}));
        float ease=hold.answer;
        bend(2,trail(V{-15,52+3*arch,-39},V{-15,61,-39}),trail(V{-21,26,-24},V{-18,37,-21}),
               trail(V{-21,10-.82f*ease,-38+ease},V{-19,24,-36}),
               trail(V{-18,9-2.46f*ease,-54+1.21f*ease},V{-20,25,-52}));
        bend(3,trail(V{-31,48+3*arch,-46},V{-31,56,-46}),trail(V{-37,26.3f,-35},V{-34,36,-31}),
               trail(V{-37,11-ease,-43+1.9f*ease},V{-33,25,-43}),
               trail(V{-35,6-3.67f*ease,-56+3.34f*ease},V{-32,23,-56}));
        // The ball of the thumb rolls from the edge onto the flat of
        // the stem. Slide down the handle as the thumb passes the
        // index. Keep the soft base clear of the palm as it folds.
        float u=hold.pivot,s=hold.arc,angle=.219f+1.37f*u;
        float cross=bell((u-.517f)/.136f);
        V first=V{31-4*u,41,-68+u}+s*V{5,1.5f,-1}+roll*V{2,-2,0};
        // Follow the last few degrees with the thumb joint too.
        // Leave room for the nail under the middle knuckle.
        float slide=1.45f*arch;
        V second={40-20*u+7.7f*s+u*u*(1.4f+2.6f*s)-1.88f*roll-.3f*slide,
                  33-u+.2f*s,-48+1.15f*u-.65f*s-1.4f*cross};
        V pad={4.68f+(9.55f-.41f*s)*cosf(angle)+.23f*cross-.23f*bell((u-.087f)/.082f),
               24.82f+(10.37f-.46f*s-.27f*u-.81f*s*u)*sinf(angle),
               -29-5.2f*u+11.05f*s-5.47f*roll-slide};
        bend(4,curl(V{20+3*roll,48+1.5f*roll,-91}),curl(first),curl(second),pad-palm.z*(1.4f*cross));
    }
};

inline void placeHands(Action& a,const string& book){
    auto& j=a.actor[JUNE];auto& f=a.actor[FELIX];
    if((book=="00"||book=="01")&&a.prop[BOX].visible&&j.visible){
        for(int hand=0;hand<2;hand++){
            Frame& box=a.prop[BOX].model;
            V at=box.local(j.bone[hand?WRIST_R:WRIST_L].o);
            float sign=hand?1:-1;
            float high=ss(69,121,at.z);
            V binding=mix(V{232*sign,144,67},V{215*sign,193,126},high);
            Grip grip(j,box,hand,binding,79);
            if(book=="01")grip.amount*=ss(28.87f,28.58f,a.time);
            grip.crate();
        }
    }
    if((book=="01"||book=="13")&&a.prop[TUMBLER].visible){
        // Pre-shape the hand on approach, before the little finger can
        // cross the glass. The heel still follows its original arc.
        Grip grasp(f,a.prop[TUMBLER].model,0,V{67,50,-70},57);
        auto distance=len(grasp.object.local(grasp.wrist.o)-V{67,50,-70});
        float closing=ss(91,35,distance);
        if(closing>grasp.amount){
            auto& w=grasp.wrist;
            V from=w.o,elbow=f.bone[ELBOW_L].o;
            float partial=grasp.amount;
            grasp.amount=closing;
            grasp.rim(36.3f,1);
            V retreat=(from-w.o)*(1-partial/closing);
            for(auto& digit:grasp.finger)for(auto& q:digit)q.xyz+=retreat;
            w.o+=retreat;
            f.bone[ELBOW_L].o=mix(elbow,f.bone[ELBOW_L].o,partial/closing);
        }else grasp.rim(36.3f,1);
    }
    if(book=="05"&&a.prop[CARTON].visible){
        Grip(f,a.prop[CARTON].model,1,V{69,46,76}).rim(50,-1);
    }
    if((book=="03"||book=="04")&&a.prop[SANDWICH].visible){
        int hand=book=="03"?0:1;
        Grip(f,a.prop[SANDWICH].model,hand,V{81,74,hand?-21.f:21.f},85).breakfast();
    }
    if((book=="00"||book=="01")&&a.prop[LETTER].visible){
        Grip grip(f,a.prop[LETTER].model,1,V{93,-50,-17},52);
        if(book=="01")grip.amount*=ss(28.36f,28.02f,a.time);
        grip.read();
    }
}

// Apply the contact pass after filtering the limbs so interpolation cannot
// put a fingertip through the table or the drinking glass mid-pickup.
inline void contact(Action& a){
    for(auto& pose:a.actor)if(pose.visible)
    for(auto& hand:pose.finger)for(auto& digit:hand)for(auto& q:digit){
        V p=q.xyz;
        if(p.y>563&&p.y<650){
            float x=fabsf(p.x)-489,z=fabsf(p.z)-329;
            float d=std::min(std::max(x,z),0.f)+hypotf(fmaxf(0,x),fmaxf(0,z))-61;
            if(d<q.w){
                // Distance to the bullnose edge in a vertical section.
                // Stay on the outside of the fillet instead of switching
                // abruptly from a vertical push to a horizontal one.
                V n=unit(V{copysignf(fmaxf(0,x),p.x),0,copysignf(fmaxf(0,z),p.z)},X);
                float vertical=p.y-622,radial=d+8;
                float top=vertical>0?vertical:0,side=radial>0?radial:0;
                float r=hypotf(top,side);
                float gap=std::min(0.f,std::max(radial,vertical))+r-8;
                V normal=r>.0001f?(n*side+Y*top)/r:mix(n,Y,ss(-1,1,vertical-radial));
                float push=fmaxf(0.f,q.w-gap);
                if(push>0)p+=normal*push*ss(563,585,p.y);
            }
        }
        if(a.prop[BOX].visible&&a.prop[BOX].model.o.y>600){
            // The thumb travels around the top edge as she regrips the
            // carton. Use a rounded distance around the die-cut stock.
            auto& m=a.prop[BOX].model;
            V v=m.local(p);
            if(fabsf(v.x)>150&&fabsf(v.z)<152&&v.y<236){
                V edge=simd_clamp(v,V{-179,-1,-139},V{179,219,139});
                V normal=v-edge;
                float length=len(normal);
                if(length<.001f){
                    normal={copysignf(1,v.x),0,0};
                    if(219-v.y<179-fabsf(v.x))normal=Y;
                    length=std::max(fabsf(v.x)-179,v.y-219);
                }else normal/=length;
                p+=m.dir(normal)*std::max(0.f,1.06f+q.w-length);
            }
        }
        for(auto item:{TUMBLER,MUG,MUG2,CARTON}){
            auto& cup=a.prop[item];
            if(!cup.visible)continue;
            V v=cup.model.local(p);
            float height=item==TUMBLER?115:item==CARTON?110:100;
            if(v.y>height+q.w||v.y< -q.w)continue;
            float radius=item==TUMBLER?36.5f:item==CARTON?51.f:40.f;
            float distance=hypotf(v.x,v.z);
            float d=fmaxf(-v.y,v.y-height);
            if(distance>radius+q.w)continue;
            float side=radius+q.w-distance,cap=q.w-d;
            // The space between a cup and its supporting surface is
            // closed. A finger approaching a cup on the table must go
            // round it, even below the midpoint of the lowest knuckle.
            float under=ss(635,662,cup.model.o.y);
            float up=ss(-5,5,side-cap)*(v.y<height*.5f?under:1);
            V fix=unit(V{v.x,0,v.z},X)*side*sat(2-2*up)+Y*(v.y<height*.5f?-1:1)*cap*sat(2*up);
            p+=cup.model.dir(fix)*ss(0,.38f,fminf(side,cap));
        }
        q.xyz=p;
    }
}
} // namespace jf
