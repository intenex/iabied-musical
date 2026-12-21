#pragma once
#include "groom.hpp"
#include "craft.hpp"
#include "hands.hpp"
#include "footwear.hpp"
#include "satchel.hpp"

namespace jf {
// When the arm crosses the placket, the cuff and the wool at the
// inside of the elbow can try to occupy the same space. Drive the
// corrective folds in the rotating chest frame. Elbow and wrist
// positions are in mm and are mirrored for the opposite sleeve.
struct CardiganFold {
    float roll=0,pinch=0,across=0,underarm=0;
#if !JF_FINE
    float flex=0;
#endif

    void pose(V elbow,V wrist,float side){
        elbow.x*=side;
        wrist.x*=side;
        auto weight=[&](V e,V w,float radius){
            V a=elbow-e,b=wrist-w;
            return ss(sq(radius),.09f*sq(radius),dot(a,a)+dot(b,b));
        };
        // The elbow leads the hand across the torso, then drops as
        // the wrist rolls up. Keep the underside of the turn free.
        float rising=weight(V{101,-55,60},V{114,18,229},54);
        underarm=fmaxf(rising,weight(V{92,-36,87},V{60,6,264},40));
        pinch=fmaxf(rising,weight(V{183,-83,7},V{241,54,118},54));
#if !JF_FINE
        flex=weight(V{224,-81,0},V{198,28,144},57);
#endif
        roll=fmaxf(underarm,fmaxf(weight(V{125,-72,49},V{151,54,179},56),
                                weight(V{112,-62,50},V{144,24,210},67)));
        across=ss(18,-8,wrist.x);
    }
};

struct Costume {
    Mesh& g;
    SleeveFit fit;
    Role who;
    const Pose& pose;
    const Frame *b;
    Frame chest,head;
    Head face;
    bool man,elder,kid;
    Paint outer,tee,trousers;
    float k,w,fold;
    Costume(Mesh& out,Role id,const Pose& p)
        :g(out),who(id),pose(p),b(p.bone),chest(b[CHEST]),head(p.skull(id)),face(id,p.e,p.convergence),
        man(face.man),elder(face.elder),kid(face.kid),
        outer(elder?0x742d39:man?0x4f657f:kid?0xd29334:0xbea68f,elder?VELVET:man?DENIM:KNIT,.78f),
        tee(elder?0x91887e:man?0xb78943:kid?0xacc4ba:0x413e3b,JERSEY,.78f),
        trousers(elder?0x6c6971:man?0x2c2b34:kid?0x283353:0x2a2a35,elder?JERSEY:DENIM,.76f) {
        face.pupil=p.pupil;face.moisture=p.moisture;face.tissue=p.tissue;
        k=len(b[NECK].o-chest.o)/156.2f;
        w=len(b[UPPER_L].o-b[UPPER_R].o)/334.f;
        V knee=unit(b[KNEE_L].o+b[KNEE_R].o-b[THIGH_L].o-b[THIGH_R].o);
        fold=ss(.43f,.95f,dot(knee,b[HIPS].z));
    }
    void neck(){
        // A continuous tapered neck blends chest, clavicle and skull. Two
        // shallow muscle ridges tighten on the side away from a head turn.
        V top=head.at({0,elder||kid?-27.f:-33.81f,elder||kid?-22.f:-24.6f});
        float twist=dot(b[HEAD].z,chest.x);
        float gap=face.jawDrop()+(elder?11.83f:kid?-8.39f:0.f);
        float scale=dot(head.y,head.y);
        g.patch(74,38,[&](float u,float t){
            float a=(u-.5f)*tau,c=cosf(a),s=sinf(a);
            float q=ss(0,1,t);
            V low=trunk(a,1,0,-.8f)-chest.y*2.15f;
            V anchor=chest.at(V{0,151,0}*k);
            V pos=mix(anchor,top,t)+chest.z*(3*k*sinf(t*pi));
            V side=unit(mix(chest.x,b[HEAD].x,.72f*q));
            V fwd=unit(mix(chest.z,b[HEAD].z,.72f*q));
            float r=(elder?65:kid?49:man?53.419f:41.85f)+5*ss(.55f,1,t);
            if(!elder&&!kid){
                // The sternocleidomastoid runs back to the skull while
                // the base spreads over the clavicle beneath the collar.
                r+=ss(.412f,.024f,t)*(man?8.33f:9.87f)*sq(s);
                float sideLean=dot(chest.x,b[HEAD].y);
                r-=(man?2.63f:2.04f)*bell((t-.51f)/.31f)*sq(c);
                r-=(man?1.21f:2.017f)*bell((t-.582f)/.284f);
                pos+=chest.z*((man?2.26f:1.713f)*w*sinf(pi*t));
                pos-=side*(3.52f*w*sideLean*sinf(pi*t));
            }
            float flare=ss(.58f,.09f,t)*(man?4.74f:2.34f);
            r+=flare*sq(s);
            // From the sternum and clavicle to the mastoid. The far
            // tendon tightens against the turn. Keep both ridges subtle
            // enough to blend into the jaw as he or she looks down.
            float tension=.5f-.5f*twist*tanhf(6*s);
            float line=fabsf(s)-(.294f+.612f*t+.065f*twist*s);
            float rise=ss(.016f,.321f,t)*ss(-.09f,.49f,c)*ss(.98f,.752f,t);
            float muscle=((3.45f+1.89f*tension)*bell(line/.155f)
                        -(1.17f+.86f*tension)*bell((line-.196f)/.138f))*rise;
            float throat=(man?2.7f:.87f)*bell(s/.27f,(t-.46f)/.148f)*sat(c);
            if(!elder&&!kid){
                float base=ss(.361f,.031f,t);
                float notch=bell(s/.204f,(t-.119f)/.11f);
                // A shallow notch between the clavicles opens as the
                // chin lifts. The outer end of the ridge vanishes into
                // the seam of the shirt instead of meeting the collar.
                float ridge=bell((t-.124f-.11f*fabsf(s))/.067f);
                float bone=sat(c)*ss(.11f,.448f,fabsf(s))*ridge;
                r+=base*(1.89f*bone-1.57f*notch);
                muscle*=man?.793f:.684f;
            }
            pos+=fwd*(throat*w);
            pos+=w*((r+muscle)*s*side+(r+muscle+3)*c*fwd);
            pos=mix(low,pos,1-powf(1-t,4.1f));
            float tendon=bell(line/.176f)*rise;
            // The underside of a speaking chin moves relative to the
            // collar. Approximate its soft local occlusion by two lobes
            // in the animated head frame, including jaw displacement.
            V p=head.local(pos)/scale;
            float chin=len((p-V{0,(who==JUNE?-64.3f:who==FELIX?-78.6f:-75.3f)-gap,46.6f})*V{.79f,1,.961f})-30;
            float jaw=len((p-V{0,-49.f-gap*.65f,13.f})*V{.702f,1,.844f})-46;
            float cover=ss(63,-6,std::min(chin,jaw));
            float inside=ss(23,-3,std::min(chin,jaw));
            float shadow=1.f-.232f*ss(.15f,.71f,t)+.036f*tendon-.044f*bell((fabsf(s)-.52f)/.19f,(t-.19f)/.122f);
            shadow*=.79f+.21f*ss(0,.18f,t);
            shadow-=.039f*bell((line-.193f)/.177f)*rise*(.57f+tension);
            if(!elder&&!kid){
                float dip=bell(s/.261f,(t-.117f)/.097f)*sat(c);
                float light=bell((fabsf(s)-.35f)/.26f,(t-.172f)/.121f)*sat(c);
                shadow+=(man?.05f:.029f)*light-(man?.181f:.172f)*dip;
                shadow-=.061f*bell((fabsf(s)-.744f)/.26f)*ss(.19f,.8f,t);
                shadow*=1-.054f*cover;
                shadow+=.034f*ss(.26f,.59f,t)-.047f*bell((t-.079f)/.081f);
                shadow+=(man?.021f:.058f)*ss(.287f,.062f,t);
                shadow-=.038f*ss(.109f,.292f,t)*ss(.71f,.431f,t)*sat(c);
            }
            V color=face.complexion*shadow;
            if(who==JUNE)color*=V{1.026f,1.047f,1.063f};
            color*=vec(1.f)-(cover*V{.202f,.261f,.31f}+inside*V{.074f,.092f,.103f})*(elder||kid?1.f:.847f);
            return Vertex(pos,Paint(color,SKIN,.63f),Q{u*345,t*200,0,cover});
        },true);
    }
    // The collar and all the trim sample the same tailored surface as the
    // shirt fronts, so the seam stays in register as the spine bends.
    V trunk(float a,float t,int layer,float offset=0)const{
        float ca=cosf(a),sa=sinf(a),front=sat(ca);
        bool jacket=layer>0;
        float scoop=powf(front,2.f);
        float top=jacket?169-27*scoop:159-(man?43:56)*scoop;
        if(!jacket&&!elder&&!kid)top=man?158-47.81f*scoop:158-57.23f*scoop;
        if(jacket&&!elder&&!kid)top=man?166-31.8f*scoop:163-47.3f*scoop;
        float bottom=jacket?(man?-319.f:who==JUNE?-414.f:-364.f):-305.f;
        // As the thigh swings up, the front hem bunches at the lap.
        // Carry the fold around the side but leave the tail long.
        float tuck=ss(-.124f,.58f,ca)*fold;
        float y=mix(bottom,top,t)+tuck*(-bottom-169)*ss(.621f,-.094f,t);
        static constexpr P chestW[]={{-370,177},{-310,168},{-246,159},{-170,148},{-90,147},{-16,157},{51,169},{83,172},{105,163},{125,142},{148,106},{164,75},{174,61}};
        static constexpr P chestD[]={{-370,127},{-298,121},{-235,114},{-175,105},{-90,103},{-12,112},{38,108},{95,94},{133,79},{160,66},{173,54}};
        float rx=profile(chestW,y),rz=profile(chestD,y);
        float outerR=jacket?(elder?16:man?10:who==JUNE?13:17):0;
        float h=ss(.70f,.97f,t);
        float fat=elder?65*bell((y+96)/185.f)+21*ss(154,106,y):0;
        float crease=(3.1f*sinf(7*a+.019f*y)+1.65f*sinf(13*a-.011f*y)+1.7f*sinf(21*a+.006f*y))*(1-h);
        crease+=bell((y+172+33*sa)/82)*(3.1f*sinf(y*.086f+3*sa)+1.3f*sinf(y*.14f+sa));
        // Long drag folds at the placket, compressive folds above the
        // belt and a softer return under the arm.
        float seam=fabsf(atan2f(sa,ca));
        float bunched=bell((y+146+28*sa)/88);
        crease+=bunched*(1+1.46f*fold)*(1.98f*sinf(y*.128f+sa*4.74f)+1.67f*sinf(y*.06f-sa*3));
        crease+=ss(.08f,.41f,t)*ss(1,.81f,t)*(2.97f*bell((seam-.62f+.079f*sinf(y*.028f))/.147f)
               -2.75f*bell((seam-.81f+.068f*sinf(y*.026f))/.092f));
        float underarm=bell((seam-1.36f)/.42f,(y+4)/75.f);
        crease+=underarm*(2.74f*sinf(.084f*y+ca*7)+1.08f*sinf(.115f*y+ca*8.6f));
        if(jacket&&!elder&&!kid){
            // Gravity pulls the front panels straight at the placket.
            // Underarm wrinkles radiate from the moving deltoid and a
            // diagonal pair curls out above the belt when seated.
            float sign=sa<0?-1.f:1.f;
            V elbow=chest.local(b[sign>0?ELBOW_L:ELBOW_R].o);
            float lift=ss(-148,128,elbow.y);
            float diagonal=y+35-(seam-.73f)*(95+21*lift);
            float strength=ss(.25f,.81f,seam)*ss(1.84f,1.35f,seam);
            crease+=strength*(1.72f+2.1f*lift)*(bell(diagonal/21.f)-1.32f*bell((diagonal+23)/13.f)+.94f*bell((diagonal+42)/12.f));
            float pull=seam-.49f-.179f*lift-.077f*sinf(.013f*y+sign);
            crease+=ss(115,62,y)*ss(-191,-81,y)*
                (2.26f*bell(pull/.087f)-1.96f*bell((pull-.085f)/.072f));
            float tension=bell((seam-.98f)/.46f,(y-78)/52);
            crease+=tension*(1.94f*sinf(a*17.1f+.05f*y)+.72f*sinf(30.2f*a-.028f*y));
        }
        if(!elder&&!kid)crease*=man?.846f:.692f;
        float pad=outerR+offset+crease*(jacket?1.12f:.52f);
        pad+=tuck*7.f*ss(.42f,0,t);
        // The facing is double thickness below the lowest button.
        // Keep its turn clear of the inner fold when Felix stands up.
        if(man&&!elder){
            float facing=ss(.41f,.19f,t)*ss(.91f,.39f,seam);
            pad+=facing*(jacket?6.37f:-3.95f);
        }
        // Drop the shoulder into the sleeve, then fold inward into the collar.
        float neck=ss(jacket?(elder||kid?.885f:man?.908f:.904f):.86f,1,t);
        float shoulder=bell((t-.883f)/.056f)*sq(sa);
        rx=mix(rx+(jacket?4.f:1.f)*shoulder, (elder?72.f:man?64.f:59.f)+(jacket?(man?7.f:5.f):0.f),neck);
        rz=mix(rz,63+12*front+(jacket?4:0),neck);
        if(!elder&&!kid){
            if(jacket){
                rx+=neck*(man?1.012f:3.32f);
                rz-=neck*(10.8f-2*front);
                pad-=neck*(man?6.31f:7.14f);
            }else{
                rx+=neck*(man?4.31f:7.87f);
                rz-=neck*(man?2.78f:1.117f);
            }
        }
        if(!jacket){
            // The undershirt and cardigan share a clavicle, including
            // its shrug. Pull the jersey down below the dropped seam,
            // then ease it back out where the tape meets the neck.
            // The last section of the cardigan turns past the shoulder.
            // Its opening angle crosses 1.215 radians on June. Following
            // it all the way would reverse the fold within one stitch.
            // Settle the band into the yoke before the two paths part.
            float start=edge(t,sa<0?-1:1)+.026f;
            float cover=ss(std::min(start,1.139f),1.215f,seam);
            if(who==JUNE){
                float yoke=.73f+.27f*ss(.531f,1.161f,seam);
                cover=mix(cover,yoke,ss(.879f,.986f,t));
            }
            float pinch=cover*ss(.58f,.843f,t);
            y-=(man?6.3f:13.4f)*pinch;
            pad-=9*shoulder+pinch*(7-4*neck);
            if(who==JUNE){
                // Turn the tee underneath the neck band before the
                // layers meet at the side of the neck. This recess
                // carries the whole rolled edge and its two seams.
                float seat=ss(.507f,.904f,seam)*ss(.895f,.987f,t);
                y-=seat*13.61f;
                pad-=seat*7.86f;
                rz-=seat*3.23f;
            }
        }else {
            // The material is held under the collar bone, then softens
            // into a dropped shoulder seam rather than a straight yoke.
            if(elder||kid)y-=6*shoulder;
            else{
                // Rise over the acromion, then curve down to the cap
                // of the sleeve. Keep the fall behind the neck shallow.
                float roll=bell((t-(man?.916f:.935f))/.081f);
                y+=(man?10.733f:18.64f)*roll*sq(sa)*(1-neck*.16f);
                // The garment carries the slope of the trapezius into
                // the stand. Round the transition onto the sleeve cap.
                float ridge=bell((t-.962f)/.048f);
                y+=ridge*(man?5.83f:11.58f)*sq(sa);
                y-=(man?1.44f:4.51f)*shoulder;
                rx+=ridge*(man?1.78f:4.07f)*sq(sa);
                float turn=bell((t-(man?.887f:.897f))/.055f);
                rx-=(man?5.164f:10.07f)*turn*sq(sa);
                y-=(man?2.386f:5.98f)*turn*sq(sa);
                // Narrow the stand where it turns across the trapezius.
                y-=neck*(man?1.371f:9.19f)*sq(sa);
                // Roll the back of the cardigan down into the yoke.
                // A raw vertical edge here catches a pin of rim light.
                if(!man){
                    float curl=ss(.949f,1,t);
                    y-=curl*ss(.62f,.997f,seam)*3.36f;
                    pad-=curl*(2.61f+1.632f*sq(sa));
                    rz-=2.49f*curl;
                    // Tuck the binding onto the slope of the trapezius.
                    // Keep the rib above the seam of the tee.
                    rx-=8.24f*curl;
                    pad-=5.11f*curl*ss(.61f,.873f,seam);
                }
                rx+=(man?5.14f:6.24f)*roll*ss(.968f,.852f,t);
            }
            pad+=1.6f*bell((fabsf(sa)-.62f)/.13f)*ss(.53,.76,t);
            pad-=1.96f*bell((fabsf(sa)-.74f)/.065f)*ss(.53,.76,t);
        }
        float c0=1+.029f*front*ss(.73f,.94f,t);
        if(!elder&&!kid){
            // A soft rib cage rounds into the hollow at the waist.
            // Let the two fronts hang over it when the spine leans in.
            float rib=bell((y-12)/107.f);
            float waist=bell((y+81)/92.f);
            rz+=(man?3.21f:3.8f)*rib*front;
            rx+=(man?3.24f:4.51f)*rib-(man?1.23f:5.6f)*waist;
            if(jacket){
                rx+=ss(-68,-291,y)*(man?3.6f:8.61f);
                rz+=fold*ss(28,-127,y)*bell((y+72)/104)*4.15f;
            }
        }
        V p={(rx+pad+fat*.5f)*sa*w,y*k,(rz+pad+fat)*ca*c0*w};
        p.z+=w*(8*bell((y-33)/104)+(!man&&!kid?11.f*bell((fabsf(sa)-.42f)/.43f,(y-2)/67)*front:0));
        if(jacket)p.y+=k*((2.2f*sinf(3*a)+4.1f*sa+5.4f*sinf(7*a)*ss(.55f,0,t))*(1-neck));
        if(jacket&&!elder){
            // Drag along the body and lift outwards. Clamp the inward
            // component at the inner tee. All buttons, ribbing, seams and
            // pocket flaps sample this same displaced material coordinate.
            float free=ss(.788f,.056f,t)*(1-.86f*tuck);
            float side=ss(-.36f,.36f,sa);
            V pull=mix(pose.tail[0],pose.tail[1],side);
            V trim=mix(pose.panel[0],pose.panel[1],side);
            float frontEdge=bell((seam-.42f)/.471f);
            float panel=frontEdge*ss(.061f,.43f,t)*ss(.912f,.48f,t);
            V lag=free*pull+panel*trim;
            float slide=(lag.x*ca-lag.z*sa)*.726f;
            float radial=lag.z*ca+lag.x*sa;
            radial=radial<0?2.81f*tanhf(radial/6.01f):radial*.81f;
            p+=w*V{slide*ca+radial*sa,.49f*lag.y+.133f*fabsf(slide),-slide*sa+radial*ca};
        }
        V lo=b[HIPS].at(p+Y*(255.6f*k));
        float transfer=ss(-290,-44,y);
        V world=mix(lo,chest.at(p),transfer);
        // A rigid rotation at each cross-section retains the width of the
        // waist as the rib cage twists above a seated pelvis.
        if(dot(b[HIPS].z,chest.z)<.987f&&transfer>0&&transfer<1){
            Frame hips=b[HIPS].offset(Y*(255.6f*k));
            float angle=atan2f(dot(hips.x,chest.z),dot(hips.z,chest.z));
            float strength=ss(.987f,.91f,dot(hips.z,chest.z));
            Frame turn=hips.turn(Y,angle*transfer);
            Frame spun=hips.turn(Y,angle);
            V aligned=mix(turn.dir(p),chest.dir(p)-spun.dir(p)+turn.dir(p),transfer);
            world=mix(world,mix(hips.o,chest.o,transfer)+aligned,strength);
        }
        {
            float fit=ss(.45f,.88f,fabsf(sa))*ss(.61f,.83f,t)*ss(1,.91f,t);
            V shoulderPos=b[sa>0?UPPER_L:UPPER_R].o;
            V diff=shoulderPos-chest.at(V{(sa>0?1.f:-1.f)*165.f*w,92*k,0});
            world+=diff*fit*.61f*(jacket?1:ss(.43f,.81f,seam));
        }
        if(!elder&&!kid&&pose.seat.x!=0&&world.y<795&&b[HIPS].o.y<728){
            // Let the cardigan land on the actual seat as it slides in.
            // Gather the extra length up the body, with a softer rolled
            // fold where the hem comes to rest. Press the back panel
            // forward when the chair moves in ahead of the pelvis.
            auto seat=pose.seat;
            Frame chair=Frame{{seat.x,0,seat.y}}.turn(Y,seat.z);
            V q=chair.local(world);
            float width=fabsf(q.x);
            auto ramp=[](float d){return .5f*(d+sqrtf(d*d+28.f));};
            float on=ss(725,605,b[HIPS].o.y)*ss(253,202,width);
            float down=on*ss(242,194,fabsf(q.z));
            float excess=ramp(401+(man?80.f:175.f)-b[HIPS].o.y);
            float scrunch=sat(excess/105)*down*ss(.24f,.02f,t);
            if(jacket){
                float low=ss(561,347,q.y);
                float roll=sin(51*t+2.3f*sa+.63f*sinf(7*a));
                float ridge=5.71f*roll+4.6f+11*bell((t-.032f)/.043f);
                q.y+=excess*down*ss(.413f,-.012f,t)*low;
                q.x+=sa*scrunch*ridge;
                q.z+=ca*scrunch*(ridge*.63f);
            }
            float lip=2.04f*ss(108,158,fmaxf(width,fabsf(q.z)*1.05f));
            float contact=399.65f+lip+scrunch*(1.23f+.68f*sinf(4*a)+.55f*sinf(9*a));
            q.y+=down*ramp(contact-q.y);
            float rail=-150-54*ss(390,603,q.y)-14*ss(603,735,q.y);
            q.z+=on*ss(158,125,width)*ss(793,703,q.y)*ss(-288,-216,q.z)*ramp(rail-q.z);
            world=chair.at(q);
        }
#ifdef JF_CURTAIN
        if(kid&&!jacket&&pose.stride>0&&t<.46f&&ca>-.10f){
            // At the top of a running step the tee can start deep inside
            // the thigh. Lift it along the upper tangent of the leg,
            // without turning the cloth inside out at the centreline.
            auto& h=b[HIPS];
            V above{};
            float lift=0;
            for(int leg:{THIGH_L,THIGH_R}){
                V start=b[leg].o,axis=b[leg+1].o-start;
                V normal=unit(cross(h.x,-axis),h.z);
                float u=sat(dot(world-start,axis)/dot(axis,axis));
                V offset=world-start-u*axis;
                float d=dot(normal,offset);
                float r=w*(79.5f-24.f*ss(0,1,u)-7.1f*ss(.47f,.03f,u))+3.8f;
                float width=sq(r)-dot(offset,offset)+d*d;
                if(width<=-280)continue;
                float top=root(.5f*(width+sqrtf(sq(width)+122500.f)));
                float shift=top-d;
                shift=.5f*(shift+sqrtf(sq(shift)+19.f))*ss(-280,248,width)*ss(-15,0,shift);
                if(shift>lift){above=normal;lift=shift;}
            }
            world+=above*(lift*pose.stride*ss(.46f,.14f,t)*ss(-.10f,.265f,ca));
        }
#endif
        if(jacket&&pose.stride>0&&t<.54f){
            // The advancing thigh carries the front panel with it.
            // Project along the panel normal as the foot swings, then
            // gather upward over a raised knee. Trim uses the same map.
            const auto& hip=b[HIPS];
            int leg=sa>0?THIGH_L:THIGH_R;
            V from=b[leg].o,axis=b[leg+1].o-from;
            V along=unit(axis);
            float u=sat(dot(world-from,axis)/dot(axis,axis));
            V gap=world-from-axis*u;
            float radius=w*(79.5f-24.f*ss(0,1,u)-7.1f*ss(.47f,.03f,u));
            float ease=pose.stride*ss(.54f,.22f,t)*ss(-.65f,-.05f,ca);
            if(ease>0&&len(gap)<radius+28){
                float load=ss(.01f,.866f,dot(hip.z,along));
                V out=unit(hip.dir({.83f*sa,.12f+.75f*load,ca}));
                V normal=unit(gap,out);
                float overlap=radius+6.4f+offset-len(gap);
                float shift=.5f*(overlap+sqrtf(sq(overlap)+55.f))*ss(-28,0,overlap);
                V lift=unit(normal+out*.61f,normal);
                world+=lift*(ease*shift/fmaxf(.66f,dot(normal,lift)));
            }
        }
        return world;
    }
    float edge(float t,float s)const{
        float curl=.018f*sinf(6*t+s)+.014f*sinf(14*t-s);
        if(elder)return .11f+.28f*ss(.43f,.92f,t);
        if(kid)return .458f+.11f*(1-t)+curl+.388f*ss(.842f,1.016f,t);
        // The horizontal radius falls quickly at the clavicle. Following
        // the same angle up the shirt would pull the band sideways and
        // make the collar flare out as the actor takes a breath.
        static constexpr P shirt[]={{.50f,.263f},{.54f,.249f},{.60f,.23f},{.64f,.22f},
            {.70f,.211f},{.74f,.206f},{.8f,.204f},{.84f,.206f},{.86f,.208f},
            {.88f,.215f},{.90f,.226f},{.92f,.2554f},{.94f,.331f},{.96f,.476f},
            {.98f,.671f},{1,.827f}};
        static constexpr P knit[]={{.5f,.475f},{.54f,.455f},{.58f,.435f},{.64f,.41f},
            {.7f,.393f},{.78f,.386f},{.82f,.385f},{.86f,.377f},{.88f,.371f},
            {.9f,.37f},{.92f,.389f},{.94f,.46f},{.96f,.593f},{.98f,.804f},{1,.972f}};
        // Invert the measured shirt cross sections to keep the two
        // sides of the placket straight over the sternum. Preserve
        // the small offset of the buttonholes from the centre seam.
        float upper=man?profile(shirt,t):profile(knit,t);
        if(who==JUNE)upper+=.331f*ss(.958f,1.012f,t);
        float lower=man?.249f+curl+.073f*ss(.33f,.85f,t):.441f+.088f*(1-t)+curl;
        return mix(lower,upper+.008f*s+.29f*curl*ss(.967f,.66f,t),ss(.443f,.573f,t));
    }
    void tops(){
        g.patch(98,54,[&](float u,float t){
            float a=(u-.5f)*tau;
            return Vertex(trunk(a,t,0),tee,Q{a*128,t*441,0,0});
        },true);
        g.tube(88,8,[&](float u){
            return four(trunk((u-.5f)*tau,.014f,0),1.58f);
        },tee.tint(.874f));
        // The rib lies flat on the jersey, with just a narrow turn
        // over the cut edge and a line of twin-needle topstitching.
        float width=kid||elder?.034f:man?.0251f:.0243f;
        g.patch(124,9,[&](float u,float v){
            float a=(u-.5f)*tau;
            float rise=elder||kid?.8f+1.3f*sinf(pi*v):.63f+.806f*sinf(pi*v);
            float dye=elder||kid?.84f+.19f*sinf(pi*v):.913f+.12f*sinf(pi*v);
            return Vertex(trunk(a,1-width*(1-v),0,rise),
                tee.tint(dye),Q{a*74,v*(elder||kid?17:11),1,0});
        },true);
        g.tube(112,7,[&](float t){
            return four(trunk((t-.5f)*tau,1-width+.001f,0,1.17f),kid||elder?.76f:.48f);
        },tee.tint(elder||kid?.76f:.894f));
        g.tube(128,9,[&](float t){
            return four(trunk((t-.5f)*tau,.999f,0,kid||elder?-1.5f:-.821f),kid||elder?3.72f:2.38f);
        },tee.tint(elder||kid?.88f:.957f));
        if(!elder&&!kid&&highDetail){
            for(float t:{.0017f,.0061f})for(int j=0;j<119;j++){
                float a=tau*(j/119.f-.5f);
                g.rod(trunk(a,1-width+t,0,1.398f),trunk(a+.038f,1-width+t,0,1.396f),
                      .199f,tee.tint(1.196f),4);
            }
        }
        if(elder){bathrobe();return;}
        g.patch(136,72,[&](float u,float t){
            float a=mix(edge(t,1),tau-edge(t,-1),u);
            if(who==JUNE){
                // Follow the fall of each front instead of shearing
                // the stitches as the rows ease around the shoulder.
                float across=u<.5f?a:tau-a;
                float s=u<.5f?1:-1;
                float roll=ss(.748f,.955f,t)*ss(2.29f,.432f,across);
                float ease=(edge(t,s)-.389f)*.194f*roll;
                float down=ss(.842f,.979f,t)*ss(.462f,1.681f,across);
                float x=(a-s*ease)*137.f,y=t*458.f+39.8f*down;
                return Vertex(trunk(a,t,1),outer.tint(1.049f),Q{x,y,0,0});
            }
            return Vertex(trunk(a,t,1),outer,Q{a*152,t*481,0,0});
        });
        for(float s:{-1.f,1.f}){
            float band=man?.123f:kid?.256f:.263f;
            auto trim=[&](float u,float t,float more){
                float a=s*(edge(t,s)+(u-.21f)*band*(1+(kid?.42f:man?.524f:.74f)*ss(.874f,1,t)));
                float loft=2.33f+sinf(pi*u)*(man?1.36f:kid?3.24f:3.39f);
                if(who==JUNE){
                    // Roll the facing over the neckline so the back of
                    // the cardigan is enclosed when she leans forward.
                    float bend=ss(.921f,.993f,t);
                    a+=s*(-.017f+.013f*u)*bend;
                    a-=s*.153f*u*ss(.938f,1.f,t);
                    loft+=bend*(3.26f+2.72f*sq(1-u));
                    loft+=1.37f*ss(.74f,.912f,t)*ss(1.016f,.942f,t);
                }
                return trunk(a,t,1,more+loft);
            };
            g.patch(16,106,[&](float u,float t){
                float shade=.967f+.059f*sinf(pi*u)-.11f*bell((u-.947f)/.065f);
                if(who==JUNE){
                    float tuck=ss(.854f,.987f,t);
                    float row=t*438+(12.56f*tuck+6.88f*ss(.919f,1,t))*(u-.29f);
                    return Vertex(trim(u,t,0),outer.tint(shade*1.089f),Q{u*38,row,1,0});
                }
                return Vertex(trim(u,t,0),outer.tint(shade),Q{u*band*154,t*498.f,1,0});
            },false,s);
            for(float u:{0.f,1.f})
                g.tube(86,8,[&](float t){return four(trim(u,t,-1.21f),man?1.54f:kid?2.76f:2.15f);},outer.tint(.935f));
            if(man){
                for(float u:{.11f,.88f})
                    for(int i=0;i<84;i++){
                        float t=i/84.f;
                        g.rod(trim(u,t,.3f),trim(u,t+.0079f,.3f),.32f,Paint(0xbbaa88),4);
                    }
                for(int i=0;i<6;i++){
                    float t=.108f+i*.133f;
                    if(s<0){
                        V at=trim(.47f,t,2.36f);
                        Scope button(g,Frame::look(at,chest.z+chest.x*.3f*s,chest.y));
                        g.oval({0,0,0},{6.349f,6.349f,2.463f},Paint(0x74533a,GLAZE,.358f),24,10);
                        g.tube(29,6,[&](float u){
                            return four(V{5.227f*sinf(tau*u),5.227f*cosf(tau*u),1.38f},.684f);
                        },Paint(0x8c6548,GLAZE,.328f));
                        g.oval({0,0,1.937f},{4.53f,4.53f,.638f},Paint(0x493326),23,8);
                        for(float q:{-1.f,1.f}){
                            for(float r:{-1.f,1.f})
                                g.oval({r*1.96f,q*1.42f,2.336f},{.791f,.761f,.38f},Paint(0x211610),9,4);
                            g.rod({-1.96f,q*1.42f,2.641f},{1.96f,q*1.42f,2.641f},.38f,outer.tint(1.496f),6);
                        }
                    }else g.rod(trim(.35f,t-.014f,.3f),trim(.35f,t+.014f,.3f),.83f,outer.tint(.56f));
                }
                collar(s);
            }
            if(!man||s>0)pocket(s);
            if(!kid)yoke(s);
        }
    }
    void bathrobe(){
        auto wine=Paint(0x652433,VELVET,.88f),velour=Paint(0x621f2c,JERSEY,.8f);
        auto welting=Paint(0x8d4b4b,JERSEY,.74f);
        auto seam=[&](float t,float sign){
            return -.46f+.067f*sinf(2.6f*t+sign*.67f)+1.169f*ss(.29f,1.08f,t);
        };
        auto drape=[&](float a,float t,float pad){
            float squeeze=12.5f*bell((t-.243f)/.081f);
            float below=sat(-t/.601f);
            float split=ss(.28f,.71f,cosf(a));
            float shift=ss(.42f,.11f,fabsf(atan2f(sinf(a),cosf(a))));
            float overlap=split*(6.2f*(a<pi?1:-1)+shift)*ss(.79f,.48f,t);
            V p=trunk(a,std::max(t,0.f),1,pad+overlap-squeeze);
            V delta=unit(b[KNEE_L].o-b[THIGH_L].o)+unit(b[KNEE_R].o-b[THIGH_R].o);
            V lower=unit(mix(-b[HIPS].y,unit(delta),.31f));
            float wave=15*sinf(7*a-1.53f*below)+8*cosf(11*a+3.12f*below);
            p+=(lower*(307+5*sinf(6*a))+b[HIPS].dir({(36+wave)*sinf(a),0,(33+wave)*cosf(a)}))*below;
            return p;
        };
        g.patch(142,112,[&](float u,float v){
            float t=mix(-.601f,1.f,v);
            float a=mix(seam(t,1),tau-seam(t,-1),u);
            return Vertex(drape(a,t,0),outer,Q{a*196,475*t,0,0});
        });
        for(float s:{-1.f,1.f}){
            auto front=[&](float t,float v){
                float a=(s>0?0:tau)+s*(seam(t,s)+(.15f+.168f*ss(.23f,.71f,t))*(v-.13f));
                float roll=6.74f+8.5f*sinf(v*pi)+5.3f*ss(.66f,1,t);
                V p=drape(a,t,roll);
                return p+chest.y*(11*ss(.87,1,t));
            };
            g.patch(12,112,[&](float u,float v){
                float t=mix(-.601f,1.f,v);
                return Vertex(front(t,u),velour.tint(1+.147f*sinf(u*pi)),Q{u*61,t*482,1,0});
            },false,s);
            for(float edge:{0.f,1.f}){
                g.tube(118,8,[&](float t){return four(front(mix(-.601f,1.f,t),edge),edge?2.61f:4.67f);},edge?welting:velour);
            }
            // Two loose patch pockets sit below the knot on the side seams.
            g.patch(22,20,[&](float u,float t){
                float angle=(s>0?0:tau)+s*(.711f+.634f*u);
                float v=t*.309f-.317f;
                return Vertex(drape(angle,v,3+6*sinf(u*pi)*t),wine,Q{136*u,159*t,0,0});
            },false,s);
            g.tube(30,9,[&](float u){
                float a=(s>0?0:tau)+s*(.711f+.634f*u);
                return four(drape(a,-.008f,4+6*sinf(pi*u)),4.39f);
            },velour);
        }
        // Rolled shawl collar behind the neck.
        g.tube(84,17,[&](float u){
            float a=mix(.682f,tau-.682f,u);
            return four(drape(a,.99f,6.f)+chest.y*8,13.51f+4.3f*sinf(u*pi));
        },velour,chest.y,1.34f);
        // A continuous flannel sash, a flat half-knot and two unequal ends.
        auto sash=[&](float a,float v){
            return drape(a,.228f+v*.115f+.019f*sinf(2*a),17.63f+2.75f*sinf(v*pi));
        };
        g.patch(138,17,[&](float u,float v){
            return Vertex(sash(u*tau,v),velour.tint(.97f+.082f*sinf(12*v)),Q{u*1260,v*52,0,0});
        },true);
        for(float t:{0.f,1.f})g.tube(144,10,[&](float u){return four(sash(tau*u,t),3.23f);},welting);
        V at=sash(.175f,.48f);
        Scope local(g,Frame::look(at,chest.z+.17f*chest.x,chest.y));
        for(float s:{-1.f,1.f}){
            g.curve({Q{0,2,12,19},Q{s*28,-13,21,22},Q{s*41,-63,16,25},
                     Q{s*43+pose.lagX*1.2f,-127,17,23},Q{s*45+pose.lagX*2,-188+s*44+pose.lagY,6,22}},
                    velour.tint(1.1f),40,17,Z,.297f);
        }
        g.oval({0,0,18},{35,24,23},velour,40,18);
        g.curve({Q{-22,20,14,15},Q{-10,11,31,18},Q{2,-13,38,17},Q{14,-23,21,16}},wine,22,13,Z,.7f);
    }
    void collar(float s){
        // Fit the stand to the neckline, then fold a single pointed
        // leaf back over the placket. The stand fills in the inside
        // of the roll when the camera looks down over a shoulder.
        auto point=[&](float u,float v,float extra=0.f){
            float front=ss(.34f,0,u);
            static constexpr P hem[]={{0,.912f},{.031f,.919f},{.066f,.928f},{.117f,.937f},
                {.196f,.944f},{.31f,.947f},{.53f,.951f},{1,.953f}};
            float bottom=profile(hem,u)-.002f*s*front;
            float t=mix(.999f,bottom,v);
            float angle=mix(edge(1,s)-.024f,.516f+.014f*s,v);
            float inner=edge(t,s)+.236f*v+.017f*s*v;
            angle=mix(angle,inner,1-ss(.012f,.23f,u));
            float a=s*mix(angle,pi,u);
            float fold=3.71f+5.86f*sinf(pi*v)+extra;
            // At the button-down points, thread and cloth settle back
            // onto the placket. Keep the lip of the roll turned out.
            fold+=front*2.36f*bell((v-.423f)/.281f)-1.43f*ss(.81f,1,v);
            V p=trunk(a,t,1,fold);
            float ripple=1.38f*sinf(24*u+2.34f*s+.64f*v)*ss(.51f,.14f,u);
            float bend=bell((u-.093f)/.131f);
            float roll=(8.86f-4.31f*front)*(1-v)+1.731f*sinf(v*pi);
            float lift=-(2.63f+1.073f*s)*front*v+v*ripple-.83f*bell((u-.078f)/.079f)*v;
            V above=chest.y*(k*(roll+lift));
            V turn=chest.z*(front*w*(3.73f+3.89f*sinf(pi*v)));
            turn+=chest.x*(s*w*v*front*(2.92f+.87f*bell((u-.16f)/.17f)));
            turn+=w*bend*(sq(v)*4.32f*chest.z+3.31f*s*v*chest.x);
            return p+above+turn;
        };
        g.patch(78,25,[&](float u,float v){
            V p=point(u,v);
            float wash=.863f+.042f*ss(.016f,.36f,v)+.116f*ss(.87f,1,v);
            return Vertex(p,outer.tint(wash),Q{u*253,v*66,0,0});
        },false,-s);
        g.patch(81,10,[&](float u,float v){
            float a=mix(edge(1,s),pi,u)*s;
            V base=trunk(a,.973f,0,-1.8f);
            V p=mix(point(u,0),base,v);
            return Vertex(p,outer.tint(.91f-.43f*v),Q{u*197,v*46,0,0});
        },false,s);
        for(float v:{0.f,1.f})g.tube(96,9,[&](float u){
            return four(point(u,v,-.58f),v>0?1.79f:2.41f);
        },outer.tint(v>0?1.14f:.96f));
        g.tube(34,7,[&](float v){return four(point(0,v,-.63f),1.87f);},outer.tint(1.067f));
        auto thread=Paint(0xaea18c);
        for(int j=0;j<58;j++){
            float u0=(j+.21f)/58.f,u1=(j+.74f)/58.f;
            g.rod(point(u0,.918f,.35f),point(u1,.918f,.35f),.28f,thread,4);
        }
        for(int j=0;j<14;j++)
            g.rod(point(.018f,j/15.f,.53f),point(.018f,(j+.62f)/15,.53f),.27f,thread,5);
    }
    void yoke(float s){
        // Flat-felled shoulder seam from the neck to the armscye.
        auto join=[&](float u,float bias){
            float a=s*(1.613f+.039f*sinf(pi*u)+bias);
            float t=mix(.977f,.911f,u);
            return trunk(a,t,1,.74f);
        };
        g.tube(25,7,[&](float u){return four(join(u,0),(.46f+.51f*sinf(u*pi))*(man?1:1.6f));},outer.tint(.943f));
        if(man)for(int i=0;i<15;i++){
            float u=i/15.f;
            g.rod(join(u,.027f),join(u+.037f,.027f),.29f,outer.tint(1.48f),4);
        }
    }
    void pocket(float s){
        auto at=[&](float u,float v,float d=0.f){
            float a=s*mix(man?.642f:kid?.93f:.812f,man?1.242f:kid?1.52f:1.536f,u);
            float t=(man?.52f:kid?.111f:.105f)+v*(man?.228f:kid?.22f:.234f)-.031f*(1-fabsf(2*u-1))*(1-v);
            if(man)t-=.0128f*sinf(pi*u)*sq(v);
            return trunk(a,t,1,3.08f+d+(man?5.321f:3.46f)*sinf(pi*u)*v);
        };
        g.patch(22,18,[&](float u,float v){
            return Vertex(at(u,v),outer.tint(.955f),Q{u*104,v*111,0,0});
        },false,s);
        for(float u:{0.f,1.f})g.tube(19,6,[&](float t){return four(at(u,t),1.15f);},outer.tint(.85f));
        g.tube(28,6,[&](float t){return four(at(t,0),1.13f);},outer.tint(.85f));
        g.tube(28,8,[&](float t){return four(at(t,1),man?2.23f:4.8f);},outer.tint(1.13f));
        if(man){
            // Turned hem across the pocket mouth, with two bartacks.
            g.patch(29,8,[&](float u,float v){
                V p=at(u,.866f+.134f*v,1.11f+.913f*sinf(pi*v));
                return Vertex(p,outer.tint(.986f+.137f*v),Q{u*102,v*17,1,0});
            },false,s);
            g.tube(28,6,[&](float t){return four(at(t,.864f,1.f),.938f);},outer.tint(.734f));
            for(float u:{.022f,.978f}){
                for(int j=0;j<21;j++){
                    float t=mix(.879f,.993f,j/20.f);
                    g.rod(at(u-.018f,t,2.76f),at(u+.018f,t,2.68f),.379f,outer.tint(1.27f),5);
                }
            }
        }
        for(int j=0;j<24;j++){
            float d=man?2.48f:.83f;
            g.rod(at(j/24.f,.89f,d),at((j+.69f)/24,.89f,d),.33f,outer.tint(1.4f),4);
        }
    }
    void limb(V a,V b0,V c,float sign,bool arm){
        size_t first=g.v.size();
        if(arm)a-=sign*chest.x*((elder||kid?20:man?18.61f:20.11f)*w)+chest.y*((elder||kid?30:man?25.54f:29.81f)*k);
        const V upper=unit(b0-a),lower=unit(c-b0);
        const float l1=len(b0-a),l2=len(c-b0);
        const float roll=arm?rolledCuff(who):1.f;
        const float cap=arm?(elder||kid?62.f:man?64.62f:61.39f):77.f;
        float thick=w*(arm?(elder?1.147f:man?.942f:kid?.951f:.964f):.981f);
        V axis=arm?chest.x:b[HIPS].x;
        V side=unit(axis-dot(axis,upper)*upper,chest.z);
        const float cosine=std::clamp(dot(upper,lower),-1.f,1.f);
        const float half=acosf(cosine)*.5f;
        const V tangent=unit(upper+lower,upper);
        const V inside=unit(lower-upper,chest.z);
        const V normal=unit(cross(tangent,inside),chest.x);
        const float ca=fmaxf(.09f,cosf(half)),sa=sinf(half);
        float ease=arm&&!kid&&!elder?ss(9*deg,26*deg,half):0;
        if(arm){
            // Transport the shoulder seam rather than projecting the
            // collarbone onto a nearly parallel upper arm.
            V v=cross(-chest.y,upper);
            side=unit(axis+cross(v,axis)+cross(v,cross(v,axis))/fmaxf(.01f,1-dot(chest.y,upper)),side);
        }
        auto armCenter=[&](float q){
            float s=q*(q<0?l1:l2);
            float radius=43;
            float arc=fabsf(s)<radius?.5f*(radius+s*s/radius):fabsf(s);
            return b0+tangent*(ca*s)+inside*(sa*arc);
        };
        auto dir=[&](float q){return unit(mix(upper,lower,ss(-.39f,.41f,q)),upper);};
        auto section=[&](float q){
            float d=arm?.255f:.18f;
            V center;
            if(q<=-1)center=a+upper*((1+q)*l1);
            else if(q<=-d)center=b0+upper*q*l1;
            else if(q>=d)center=b0+lower*q*l2;
            else{
                float t=.5f+.5f*q/d;
                V p=b0-upper*(d*l1),r=b0+lower*(d*l2);
                center=mix(mix(p,b0,t),mix(b0,r,t),t);
            }
            V tangent=dir(q);
            V guide=rot(side,cross(upper,lower)/std::max(.001f,len(cross(upper,lower))),
                acosf(std::clamp(dot(upper,lower),-1.f,1.f))*ss(-.39f,.41f,q));
            if(ease>0){
                center=mix(center,armCenter(q),ease);
                float x=ss(-.39f,.39f,q);
                float a=2*half*x;
                V axis=rot(upper,normal,a);
                tangent=unit(mix(tangent,axis,ease),tangent);
                guide=unit(mix(guide,rot(side,normal,a),ease),guide);
            }
            V y=unit(cross(tangent,guide),chest.z);
            return Frame{center,cross(y,tangent),y,tangent};
        };
        float start=-1.f-(cap*thick)/l1;
        auto seam=[&](float q,float a){
            // Outseam winds slightly towards the front of the shin.
            float turn=sign*(.055f+.046f*sinf(3.1f*q)-.12f*ss(.02f,.71f,q));
            return 59.f*sign*sinf(a-turn);
        };
        CardiganFold wool;
        if(arm&&who==JUNE)wool.pose(chest.local(b0),chest.local(c),sign);
        if(arm&&!elder&&!kid){
            fit.begin(chest,k,upper);
            fit.denim=who==FELIX;
            for(int j=0;j<=40;j++){
                float t=j/40.f;
                for(int i=0;i<=38;i++){
                    float a=mix(edge(t,sign)*.86f,pi,i/38.f)*sign;
                    fit.add(chest.local(trunk(a,t,1)),i<3?5.f:1.5f);
                }
                // A sleeve moving across June's body rests on the tee
                // between the open fronts. Otherwise the lower layers
                // sink into the opening and snap out on the other side.
                if(wool.across>0)for(int i=0;i<=7;i++){
                    float a=sign*i*.073f;
                    fit.add(chest.local(trunk(a,t,0)),(wool.across-1)*186);
                }
            }
        }
        auto surface=[&](float q,float a,float cuff){
            auto f=section(q);
            float wave=arm?.11f:.085f;
            float pos=q*(q<0?l1:l2);
            float loose=arm?(elder||kid?1.08f:man?1.219f:1.084f):.8f;
            float crease=loose*bell((q-.014f)/.52f);
            float phi=pos*wave+1.5f*sinf(a+sign)+1.17f*sinf(2*a+.008f*pos);
            float rumple=crease*(3.6f*sinf(phi)+1.47f*sinf(phi*2.03f)+1.44f*sinf(2.68f*phi));
            float r;
            if(arm)r=69.f-14.5f*ss(-.99f,-.26f,q)+2.f*bell(q/.36f)-13*ss(.01f,.62f,q);
            else r=78-24*ss(-1,0,q)+4.f*bell((q-.34f)/.24f)-14.f*ss(.49f,.91f,q);
            float dome=q<-1?root(1-sq((q+1)/(1+start))):1;
            float sag=arm?3.14f*bell((q+.44f+.12f*cosf(2*a))/.083f):1.76f*bell((q-.82f)/.075f);
            float drag=2.11f*sinf(6*a+q*2)+1.42f*sinf(4*a+q*3)+1.06f*sinf(8*a-q);
            r+=rumple+(sag+drag)*ss(-1.12f,-.7f,q);
            if(!arm){
                r-=7.15f*ss(-.53f,-.97f,q);
                if(!elder){
                    float bend=sat(1-dot(upper,lower));
                    float hollow=dot(f.x*cosf(a)+f.y*sinf(a),lower-upper);
                    float line=q+.174f*sign*sinf(a+.49f);
                    float press=ss(-.72f,.89f,hollow)*bend;
                    float tension=bend*ss(-.13f,-1.08f,hollow);
                    r-=tension*rumple*.81f;
                    r+=press*(4.8f*bell((line-.127f)/.08f)-4.56f*bell((line-.024f)/.061f)
                           +3.54f*bell((line+.103f)/.066f)-2.76f*bell((line+.163f)/.045f));
                    float high=line+.36f+.083f*cosf(2*a+sign);
                    r+=bend*(2.72f*bell(high/.056f)-1.95f*bell((high+.061f)/.067f));
                    float ankle=q+.039f*sinf(2*a)-.034f*sign*cosf(a);
                    r+=2.62f*bell((ankle-.726f)/.051f)-1.38f*bell((ankle-.785f)/.04f);
                    float flat=seam(q,a);
                    r+=ss(.46f,.85f,sign*cosf(a))*ss(-1,-.71f,q)*
                        (1.84f*bell(flat/5.41f)-.73f*bell((flat-7.21f)/3.27f));
                }
            }
            if(arm&&!kid&&!elder){
                float bend=1-dot(upper,lower);
                r-=(man?2.19f:4.124f)*ss(-.25f,-.96f,q);
                float crown=ss(-.31f,-.82f,q);
                r+=crown*(1.64f*sinf(4*a+q)+1.03f*sinf(8*a-q))*ss(start,-1.f,q);
                float pull=(q+.384f+.147f*sinf(a+.346f*sign));
                r+=.64f*(1+1.21f*bend)*(2.83f*bell(pull/.065f)-1.93f*bell((pull+.065f)/.04f));
            }
            if(arm&&!elder&&!kid){
                // Bunch fabric upstream of the cuff. The inside hollow
                // deepens on a bent elbow while the outside pulls taut.
                float span=man?.18f:.226f;
                float u=q-roll+span+.026f*sinf(a+sign);
                float bend=sat(1-dot(upper,lower));
                float hollow=dot(f.x*cosf(a)+f.y*sinf(a),lower-upper);
                if(man)r-=.759f*rumple*bell((q-roll+span)/.092f);
                else r-=.68f*rumple*bend*ss(.69f,1.34f,hollow)*bell((q+.17f)/.23f);
                float rollFold=bell((u+.083f)/.063f);
                float trough=bell((u+.017f)/.041f);
                r+=(man?3.41f:6.64f)*rollFold-2.57f*trough;
                r-=hollow*bend*4.33f*bell(q/.29f);
                r+=bend*(1.88f+1.25f*hollow)*bell((u+.19f)/.163f)*sinf(41*u+1.4f*cosf(a));
                if(cuff>0){
                    float arc=root(1-sq((sat(cuff)-.5f)*2));
                    r+=(man?6.48f:4.471f)+(man?2.96f:6.37f)*arc-rumple*.32f;
                    r+=1.08f*bell((cuff-.882f)/.08f);
                }
            }else if(cuff>0)r+=3.15f+2.67f*sinf(pi*cuff);
            if(arm&&!man&&!kid&&!elder){
                // Crush the fine wrinkles on the hidden side of the
                // elbow as it slides over the front of the cardigan.
                float load=ss(-.32f,-.85f,sign*cosf(a))*ss(.86f,.98f,cosine);
                r-=.68f*rumple*load*bell((q+.08f)/.35f);
            }
            if(wool.pinch>0){
                float inner=ss(.54f,.84f,sinf(a))*ss(-.03f,-.41f,cosf(a));
                r-=.35f*rumple*inner*wool.pinch*bell((q+.038f)/.14f);
            }
#if !JF_FINE
            // The lower resolution mesh samples opposite crests of a
            // pleat at full flexion. Keep those ridges shallower there.
            if(wool.flex>0){
                float inner=ss(.34f,.86f,sinf(a));
                r-=.4f*inner*wool.flex*rumple*bell((q+.265f)/.26f);
            }
#endif
            V unit=f.x*cosf(a)+f.y*sinf(a);
            V point=f.o+unit*(thick*r*dome);
            if(ease>0){
                // The inner meridian cannot travel back through the
                // upper sleeve. Let the wool turn gradually through the
                // joint, while the far side wraps around the elbow.
                V around=rot(side,upper,a);
                float inward=dot(around,cross(normal,upper));
                float width=thick*r*dome;
                float s=q*(q<0?l1:l2);
                float angle=half*(2*ss(-.39f,.39f,q)-1);
                float x=width*sinf(angle);
                if(inward>0&&fabsf(s)>.0001f){
                    float cap=fmaxf(.001f,fabsf(s)*ca*.784f);
                    if(wool.pinch>0)cap*=1-.215f*wool.pinch*bell((q+.01f)/.22f);
                    float ratio=sq(inward*x/cap);
                    x*=1/sqrtf(sqrtf(1+ratio*ratio));
                }
                float y=root(sq(width)-sq(x));
                V target=f.o+normal*(dot(around,normal)*width)+(inside*y-tangent*x)*inward;
                point=mix(point,target,ease);
            }
            if(!arm&&!elder&&!kid&&pose.seat.x!=0&&q<-.19f&&point.y<496&&b[HIPS].o.y<610){
                // Load the underside of the thigh against the cushion of
                // the carved seat. Let the cloth fall back to the knee
                // beyond the front edge, still free on a standing leg.
                V seat=pose.seat;
                V p=Frame{{seat.x,0,seat.y}}.turn(Y,seat.z).local(point);
                float contact=ss(609,554,b[HIPS].o.y)*ss(-.84f,-.49f,upper.y);
                // Upper surface of the carved seat, including the raised
                // sides and lower lip. Let the fabric fall clear of the
                // edge and keep a rounded pressure crease beneath the thigh.
                float radial=std::max(fabsf(p.x),fabsf(p.z)*1.044f);
                float high=398.18f+3.17f*ss(91,163,radial)-2.54f*ss(145,205,p.z);
                contact*=ss(245,201,fabsf(p.z))*ss(253,209,fabsf(p.x));
                float underside=ss(.19f,-.79f,unit.y)*ss(-.19f,-.52f,q)*ss(start,-1.f,q);
                float low=point.y-(man?24:22)*underside;
                float h=low-high;
                float rest=high+.5f*(h+sqrtf(h*h+15.7f));
                point.y=mix(point.y,rest,contact);
            }
            if(!arm)return point;
            // The lower edge of the cuff must clear the body before
            // the sleeve can give into the soft hollow under the arm.
            float trim=cuff>0?(man?3.86f:2.51f):0;
            if(wool.roll>0&&cuff>0)trim*=1-wool.roll*ss(.51f,0,cuff);
            V dressed=fit.yield(point,q,trim);
            if(wool.underarm>0&&cuff==0){
                float give=wool.underarm*ss(-.26f,-.79f,sinf(a))*bell((q+.421f)/.192f);
                dressed=mix(dressed,point,.05f*give);
            }
            return dressed;
        };
        if(!arm){
            // The double-turned hem adds a little weight around the ankle.
            g.patch(37,8,[&](float u,float t){
                float q=mix(.829f,.918f,t)+.012f*sinf(tau*u+.092f*sign);
                return Vertex(surface(q,tau*u,.101f+.74f*t),trousers.tint(1.083f),Q{u*268,t*33,0,0});
            },true);
            for(float q:{.833f,.916f})g.tube(36,6,[&](float u){
                return four(surface(q+.012f*sinf(tau*u+.092f*sign),tau*u,.6f),1.081f*k);
            },trousers.tint(1.31f));
        }
        Paint fabric=arm?outer:trousers;
        g.patch(highDetail?63:42,highDetail?84:67,[&](float u,float t){
            float q=mix(start,roll,t);
            float shade=1-.064f*bell((q-.05f)/.14f);
            float side=sign*cosf(tau*u);
            Q tex{u*(arm?345.f:381.f),t*((arm?l1+l2*roll:(elder?454.f:kid?319.f:man?499.f:470.f))+cap),0,0};
            if(!arm&&!elder){
                tex.z=seam(q,u*tau);
                tex.w=4*ss(.46f,.81f,side)*ss(-1,-.77f,q);
            }
            return Vertex(surface(q,u*tau,0),fabric.tint(shade),tex);
        },true);
        if(arm){
            if(!elder&&!kid){
                // The cap is set in above the first drag fold. A thin
                // ridge of the same fabric runs around the armscye.
                auto armscye=[&](float u,float v){
                    float a=tau*u;
                    float q=-.981f+.051f*sign*cosf(a)-.019f*sinf(2*a)+v;
                    return surface(q,a,0);
                };
                g.tube(62,8,[&](float t){
                    return four(armscye(t,0),(man?.863f:1.389f)*w);
                },outer.tint(man?.914f:.963f));
                if(man){
                    g.tube(62,6,[&](float t){return four(armscye(t,.022f),.537f*w);},outer.tint(1.08f));
                    if constexpr(highDetail)for(int i=0;i<83;i++)
                        g.rod(armscye(i/83.f,.016f),armscye((i+.64f)/83,.016f),.286f,outer.tint(1.29f),4);
                }
            }
            float length=elder?.172f:kid?.18f:man?.18f:.226f;
            g.patch(46,14,[&](float u,float t){
                float q=roll-length*(1-t)+.018f*sinf(tau*u+sign);
                V p=surface(q,u*tau,t+.001f);
                return Vertex(p,fabric.tint(man?1.115f:.94f),Q{u*311,t*length*l2,man?2.f:1.f,0});
            },true);
            for(float t:{0.f,1.f}){
                g.tube(48,8,[&](float u){
                    float q=roll-length*(1-t)+.018f*sinf(tau*u+sign);
                    return four(surface(q,u*tau,.007f),(elder||kid?3.55f:man?2.41f:3.91f)*w);
                },fabric.tint(man?1.15f:1));
            }
            // Soft gathered return at the rolled sleeve. No hollow gap to skin.
            g.patch(42,8,[&](float u,float t){
                float q=roll+.018f*sinf(tau*u+sign);
                V p=surface(q,u*tau,0);
                return Vertex(mix(p,section(q).o,t*.55f),fabric.tint(1-.46f*t),Q{u*311,40*t,0,0});
            },true);
            if(!elder&&!kid&&pose.seat.x!=0)restOnMaple(g,first);
        }
    }
    void schoolbag(){
        // The upper seam is fixed at the shoulder. Let the body of the
        // bag lag a little on each step while the straps remain grippable.
        Scope frame(g,chest);
        Craft kit(g);
        Satchel bagBody(g);
        auto canvas=bagBody.canvas,piping=bagBody.piping,lining=bagBody.lining,pull=bagBody.pull;
        V bag={pose.lagX*.825f,-50+pose.lagY*.73f,-126};
        {
            Scope pack(g,Frame{bag}.turn(Z,pose.lagX*.012f));
            bagBody.pack();
        }
        for(float s:{-1.f,1.f}){
            auto strap=Satchel::path(bag,s);
            // The piping and woven webbing share the same cross-section.
            // Twist follows the shoulder rather than a rotating tube guide.
            auto web=[&](float t,float across,float depth){
                Q p=spline(strap,t);
                V run=unit(spline(strap,std::min(1.f,t+.002f)).xyz-
                           spline(strap,std::max(0.f,t-.002f)).xyz);
                V normal=unit(cross(X,run),Z);
                V wide=unit(cross(run,normal),X);
                return p.xyz+wide*(across*p.w)+normal*(depth*5.44f);
            };
            g.patch(20,63,[&](float u,float t){
                float x=cosf(tau*u),y=sinf(tau*u);
                x=copysignf(powf(fabsf(x),.57f),x);
                y=copysignf(powf(fabsf(y),.67f),y);
                return Vertex(web(t,x,y),canvas.tint(.982f+.037f*y),Q{u*79,t*488,0,0});
            },true,-1);
            for(float edge:{-1.f,1.f})g.tube(61,7,[&](float t){
                return four(web(.16f+.84f*t,.931f*edge,.584f),1.5f);
            },lining);
            if constexpr(highDetail)for(float side:{-1.f,1.f})for(int j=0;j<60;j++){
                float t=.14f+j*.0111f;
                g.rod(web(t,.75f*side,.891f),web(t+.0064f,.75f*side,.891f),
                      .313f,lining.tint(1.07f),4);
            }
            {
                Scope buckle(g,Frame{{s*74,-51,82}}.turn(Z,s*.142f));
                kit.box({},{38,21,13},4,piping,2);
                kit.box({0,0,6},{29,7,4},1.6f,lining);
                kit.box({0,-25,-1},{22,42,4},1.5f,piping);
                kit.box({0,-42,2},{23,8,6},2.5f,pull);
            }
        }
        // A small embroidered sun on the left strap echoes her drawing.
        for(int j=0;j<8;j++){
            float a=j*tau/8;
            V n=X*cosf(a)+Y*sinf(a),center={66,63,80};
            g.rod(center+n*5,center+n*10,1.45f,kit.ochre,6);
        }
        g.oval({66,63,81},{6.3f,6.1f,2.74f},kit.ochre,26,11);
    }
    void lowerBody(){
        {
            Scope hips(g,b[HIPS]);
            g.oval({0,4,0},{143*w,96*k,93*w},trousers,54,29);
        }
        for(int i=0;i<2;i++){
            int leg=i?THIGH_R:THIGH_L;
            limb(b[leg].o,b[leg+1].o,b[leg+2].o,i?-1:1,false);
            Scope foot(g,b[leg+2]);
            Footwear{g,who,i?-1:1}.build();
        }
    }
    void build(bool full=true,LipRows* lips=nullptr){
#ifdef JF_TAKE
        size_t below=g.v.size();
#endif
        if(full)lowerBody();
        neck();tops();
        if(kid)schoolbag();
        for(int i=0;i<2;i++){
            int arm=i?UPPER_R:UPPER_L;
            limb(b[arm].o,b[arm+1].o,b[arm+2].o,i?-1:1,true);
            Hand(g,pose,face,w,i).build(&fit);
        }
#ifdef JF_TAKE
        // Keep the coat response separate from the portrait.
        for(;below<g.v.size();++below)g.v[below].p.w+=.4375f;
#endif
        Scope skull(g,head);
        Groom(face,g,pose.fringe,pose.knot).portrait(lips);
    }
};
} // namespace jf
