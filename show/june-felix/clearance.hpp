#pragma once
#include "settle.hpp"

namespace jf {
// The Race. Establish contact on the table before picking up the
// offer. Work after wrist filtering so it cannot separate the pads and
// the edge of the paper on the way up.
inline void pickUpOffer(Action& a){
    float t=a.time;
    if(t<=34.211f||t>=34.876f)return;
    Gesture hand(a.actor[FELIX],1);
    Frame& page=a.prop[LETTER].model;

    // The bottom edge peels away first. Keep the far corner on the
    // table until the thumb takes the weight, then follow the wrist.
    float peel=bump(34.306f,34.401f,34.572f,34.824f,t);
    float rise=fmaxf(0,page.o.y-631.5f-105*fabsf(page.x.y));
    float tilt=-(atan2f(page.y.y,page.z.y)+asinf(rise/297))*peel;
    Frame flat=page;
    page=page.turn(X,tilt);
    auto turn=[&](V axis){return rot(axis,page.x,tilt);};
    auto w=hand.wrist;
    hand.move({page.at(flat.local(w.o)),turn(w.x),turn(w.y),turn(w.z)});

    // Seat the middle finger first. The other fingers curl by different
    // amounts. Recover the reach from the length of each phalanx.
    float press=bump(34.211f,34.386f,34.758f,34.876f,t);
    const float pads[]={6.18f,6.12f,7.43f,8.81f};
    const float arches[]={2,1.45f,2.18f,2.37f};
    for(int d=0;d<4;d++){
        auto& q=hand.finger[d];
        float stop=pads[d]+(highDetail?0.f:.17f);
        float bend=press*(stop-page.local(q[3].xyz).z);
        V last=q[0].xyz;
        for(int k=1;k<=3;k++){
            V old=q[k].xyz;
            V v=page.local(old)-page.local(q[k-1].xyz);
            v.z+=bend*(k==1?.52f:k==2?.85f:1.f);
            v.z+=press*arches[d]*(k==1?1.f:k==2?.73f:0.f);
            v.y=root(sq(len(old-last))-sq(v.x)-sq(v.z));
            q[k].xyz=q[k-1].xyz+page.dir(v);
            last=old;
        }
    }

    // Roll around the lower edge, then slide under the sheet. The two
    // hand meshes have slightly different pad radii.
    auto& q=hand.finger[4];
    float hold=bump(34.215f,34.39f,34.744f,34.854f,t);
    if(hold<=0)return;
    float slip=ss(34.56f,34.747f,t);
    float phi=mix(.4f,pi,ss(34.433f,34.655f,t));
    float x=14+18*ss(34.38f,34.737f,t);
    float y=-(highDetail?10.16f:10.53f)*sinf(phi)+17*ss(34.626f,34.755f,t);
    float pad=9.62f+(highDetail?.21f:.32f)*ss(1.5f,0,phi);
    if(highDetail)pad-=.17f*ss(1.96f,2.98f,phi);
    float z=pageSurface(x,0,a.curl)+pad*cosf(phi);
    V tip=mix(q[3].xyz,page.at({x,y,z}),hold);

    // Bend the knuckle outwards without stretching either link. Keep
    // the distal joint clear of the table while the pad turns.
    float l1=len(q[1].xyz-q[0].xyz);
    float l2=len(q[2].xyz-q[1].xyz);
    float l3=len(q[3].xyz-q[2].xyz);
    float h=mix(4.2f,-5.62f,slip),r=mix(6.1f,3.1f,slip);
    V from=page.dir({r,-root(sq(l3)-r*r-h*h),h});
    V mid=tip+unit(mix(q[2].xyz-q[3].xyz,from,hold))*l3;
    // Open the first metacarpal as the pad rolls under the edge.
    // Keep the two distal joints on the arc that met the paper.
    q[0].xyz+=page.dir({6,-6.7f,-.77f})*(hold*bell((t-34.566f)/.126f)*ss(34.72f,34.637f,t));
    V start=q[0].xyz,axis=unit(mid-start);
    float span=len(mid-start);
    float along=(sq(l1)-sq(l2)+sq(span))/(2*span);
    V pole=q[1].xyz-start;
    q[1].xyz=start+along*axis+unit(pole-axis*dot(axis,pole))*root(sq(l1)-sq(along));
    q[2].xyz=mid;
    q[3].xyz=tip;
}

inline void seatTurn(Action& a){
    if(a.time<35.82f||a.time>37.813f)return;
    // Register the pinch on the filtered page after the free wrist
    // solve. The lower hand can slide along the edge without letting go.
    auto& p=a.actor[FELIX];
    Pose dest=p;
    turnGrip(dest,a.prop[LETTER].model,a.time);
    for(int it=0;it<7;it++)projectHand(dest,1);
    float apply=bump(35.82f,36.078f,37.595f,37.813f,a.time);
    p.bone[WRIST_R]=shortTurn(p.bone[WRIST_R],dest.bone[WRIST_R],apply);
    for(int j=0;j<5;j++)for(int k=0;k<4;k++)
        p.finger[1][j][k]=mix(p.finger[1][j][k],dest.finger[1][j][k],apply);
}
// As the upper corner swings between the hands, carry the sheet
// forward in the same arc as both shoulders. Keep the spread of the
// fingers and the slip of each pad in the sheet's own frame.
inline void transferLetter(Action& a){
    pickUpOffer(a);
    float t=a.time;
    float lead=bump(36.08f,36.49f,36.57f,36.998f,t);
    float extend=bump(36.19f,36.61f,36.68f,37.21f,t);
    float out=bump(36.042f,36.372f,37.46f,37.781f,t);
    if(!out&&!extend&&!lead)return;
    auto& p=a.actor[FELIX];auto& chest=p.bone[CHEST];
    V delta=chest.dir({12*lead,23*extend,7*extend});
    a.prop[LETTER].model.o+=delta;
    for(int side:{0,1}){
        Gesture hand(p,side);
        hand.shift(delta,0);
        auto& shoulder=p.bone[side?UPPER_R:UPPER_L].o;
        float s=side?-1:1;
        float brace=side?bump(36.134f,36.69f,37.137f,37.39f,t):
                          bump(36.131f,36.475f,36.829f,37.164f,t);
        shoulder+=chest.dir({-12*s,5,23})*brace;
        auto& w=hand.wrist;
        V from=(hand.finger[1][0].xyz+hand.finger[2][0].xyz)*.5f-w.o;
        V axis=chest.dir({-.692f,.437f,.614f});
        float weight=.34f*brace;
        if(side){
            V line=unit(w.o-shoulder);
            V pole=chest.dir({-.42f,-1,.21f});
            V middle=.5f*(shoulder+w.o);
            V elbow=middle+unit(pole-line*dot(line,pole))*root(sq(187.f*1.06f)-sq(len(middle-w.o)));
            axis=unit(w.o-elbow);
            weight=(.527f-.157f*bell((t-37.312f)/.173f))*bump(36.126f,36.645f,37.257f,37.71f,t);
        }
        V to=unit(mix(unit(from),axis,weight))*len(from);
        V shift=from-to;
        w.o+=shift;
        hand.finger[4][0].xyz+=shift*(side?.194f:.303f);
        hand.finger[4][1].xyz+=shift*(side?.063f:.16f);
        if(!side){
            // The thumb slips behind the corner while the fingertips are
            // still open on the printed side. Touch only after it clears.
            float pad=1.17f*bell((t-36.931f)/.047f);
            V slide=a.prop[LETTER].model.z*pad;
            hand.finger[4][2].xyz-=slide*.84f;
            hand.finger[4][3].xyz-=slide;
        }
        V line=unit(w.o-shoulder);
        V pole=chest.dir({.39f*s,-1,side?.352f:.456f});
        V center=.5f*(shoulder+w.o);
        float radius=root(sq(187.f*1.06f)-sq(len(center-w.o)));
        V elbow=center+unit(pole-line*dot(line,pole))*radius;
        hand.elbow.o=mix(hand.elbow.o,elbow,out);
        elbowArc(p,side,1.06f);
    }
}


// June lifts her hand off the keys before resting it on the near edge.
inline void leaveKeys(Action& a){
    auto& j=a.actor[JUNE];
    if(!j.visible)return;
    float settle=ss(18.205f,18.891f,a.time);
    if(!settle)return;
    Gesture right(j,1);
    right.rest(Frame::look({-465,655,273},V{.97f,0,-.142f}),settle);
    right.shift(Y*(51*bell((a.time-18.588f)/.167f)),.61f);
    Frame c=j.bone[CHEST];
    V origin=j.bone[UPPER_R].o,tip=right.wrist.o;
    V mid=(origin+tip)*.5f,normal=unit(tip-origin);
    V pole=c.dir({-.37f,-1,-.7f});
    V elbow=mid+unit(pole-normal*dot(normal,pole))*root(sq(187.f)-sq(len(tip-mid)));
    right.elbow.o=mix(right.elbow.o,elbow,ss(18.29f,18.864f,a.time));
    elbowArc(j,1,1.f);
}

// Carry some of the box's weight in the shoulder. At full extension
// her left elbow would lock across the buttons of her cardigan.
inline void braceCarton(Action& a){
    auto& p=a.actor[JUNE];
    if(!p.visible||!a.prop[BOX].visible)return;
    float t=a.time;
    auto& b=p.bone;
    V wrist=b[WRIST_L].o;
    V& root=b[UPPER_L].o;
    float brace=bump(3.363f,3.837f,27.594f,28.61f,t)*ss(319,369,len(wrist-root));
    if(!brace)return;
    auto& chest=b[CHEST];
    root+=chest.dir({-3,-1,17})*brace;
    V span=wrist-root;
    V aim=unit(span);
    V pole=chest.dir({.852f,.069f,.498f});
    V lift=unit(pole-aim*dot(pole,aim));
    V target=(wrist+root)*.5f+lift*std::sqrt(fmaxf(13*13,sq(187.f)-.25f*dot(span,span)));
    auto& elbow=b[ELBOW_L].o;
    elbow=mix(elbow,target,brace);
    elbowArc(p,0,1.f);
}

// A loose hand comes forward before it passes across a lapel, and
// returns to the body once the fingertips are clear.
inline void gestureRoom(Take& take){
    auto& id=take.id;
    for(auto& a:take.frames){
        float t=a.time;
        auto redirect=[&](Role role,int side,V move,float weight){
            auto& p=a.actor[role];
            weight*=ss(.723f,.009f,p.anchor[side]);
            if(!p.visible||weight<.0001f)return;
            Gesture(p,side).shift(p.bone[CHEST].dir(move)*weight,.49f);
            elbowArc(p,side,role==FELIX?1.06f:role==ADA?.68f:1);
        };
        if(id=="01"){
            braceCarton(a);
            // She lifts off the folded vest and clears the near corner
            // of the box before letting her hands fall to her sides.
            auto& box=a.prop[BOX];
            if(box.visible&&a.actor[JUNE].visible&&t>35.4f&&t<37.4f){
                auto& j=a.actor[JUNE];
                for(int side:{0,1}){
                    float swing=side?bell((t-35.862f)/.137f):bell((t-36.802f)/.134f);
                    Gesture(j,side).shift(box.model.dir(side?V{5,1,19}:V{0,0,3})*swing);
                    elbowArc(j,side,1);
                }
            }
            redirect(FELIX,0,V{10,0,7},bump(103.51f,104.092f,106.41f,107.002f,t));
            float pass=bell((t-29.073f)/.218f)+bell((t-35.63f)/.236f);
            redirect(JUNE,1,V{-18,0,13},pass);
            redirect(FELIX,1,V{0,0,14},bell((t-89.63f)/.266f));
        }else if(id=="04"){
            // Let his elbow open out from his hip on the turn.
            float turn=bump(.571f,.889f,1.62f,1.992f,t);
            if(turn){
                auto& p=a.actor[FELIX];
                auto& elbow=p.bone[ELBOW_R].o;
                auto& c=p.bone[CHEST];
                float lead=ss(-281,-201,c.local(elbow).x);
                elbow+=c.dir({-59,-15,27})*(lead*turn);
                elbowArc(p,1,1.06f);
            }
        }else if(id=="06"){
            // Unfold the left hand outside the shirt as the arm rises.
            redirect(FELIX,0,V{19,0,16},bell((t-29.039f)/.186f)+.71f*bell((t-30.652f)/.182f));
            redirect(FELIX,0,V{15,0,-3},bell((t-1.127f)/.187f));
        }else if(id=="08"){
            // Across the landing as his lead leg changes.
            redirect(FELIX,0,V{15,0,1},bell((t-12.976f)/.137f));
            redirect(FELIX,1,V{-16,0,2},bell((t-13.153f)/.146f));
            redirect(FELIX,1,V{-21,0,3},bell((t-13.567f)/.193f));
        }else if(id=="10"||id=="13"){
            if(id=="13")redirect(JUNE,0,V{14,2,10},bell((t-7.425f)/.199f));
            // The wrist leads, making room for the index finger to lift.
            redirect(JUNE,1,V{-4,0,12},bell((t-(id=="10"?50.584f:55.016f))/.148f));
        }else if(id=="14"){
            redirect(FELIX,0,V{25,14,41},bump(13.271f,13.75f,13.919f,14.208f,t));
            redirect(FELIX,0,V{1,14,0},bell((t-14.071f)/.136f));
            redirect(FELIX,0,V{9,0,13},bell((t-33.435f)/.177f));
            float fold=bump(17.02f,17.346f,17.59f,17.847f,t)+bell((t-18.57f)/.106f);
            for(int side:{0,1})redirect(JUNE,side,V{side?-5.f:5.f,0,0},fold);
        }else if(id=="15"){
            redirect(FELIX,1,V{-4,0,35},bump(3.336f,3.557f,3.657f,3.935f,t));
        }else if(id=="16"){
            redirect(JUNE,0,V{14,2,10},bell((t-8.296f)/.199f));
            redirect(JUNE,1,V{0,4,0},bell((t-39.893f)/.114f));
            redirect(JUNE,0,V{0,26,8},bell((t-40.012f)/.213f));
            redirect(JUNE,1,V{-19,0,23},bell((t-24.636f)/.153f));
            redirect(JUNE,0,V{8,0,16},bell((t-33.689f)/.339f));
        }else if(id=="18"){
            redirect(FELIX,0,V{13,0,8},bell((t-25.504f)/.183f));
            redirect(JUNE,1,V{-7,0,31},bump(49.025f,49.324f,49.826f,50.156f,t));
            redirect(JUNE,1,V{-2,32,14},bell((t-50.17f)/.174f));
        }else if(id=="19"){
            // The left arm swings past her knee before she finds
            // the strap of the schoolbag.
            redirect(ADA,0,V{9,0,0},bump(58.731f,58.913f,59.45f,59.654f,t));
            redirect(FELIX,0,V{7,0,11},bell((t-48.225f)/.177f));
            redirect(JUNE,1,V{-14,0,7},bump(61.804f,62.049f,62.451f,62.683f,t));
            redirect(JUNE,1,V{-2,0,18},bell((t-50.506f)/.264f));
            redirect(JUNE,1,V{-4,0,24},bump(58.521f,58.974f,59.312f,59.786f,t));
        }else if(id=="18~enforce"){
            redirect(FELIX,0,V{24,0,21},bump(1.426f,1.811f,3.194f,3.549f,t));
        }
    }
}

// In open gestures the hands meet and sweep apart. Preserve the
// rhythm and finger shape. Ease the palms apart before a close pass.
inline void separateHands(Take& take,Role role){
    const int n=int(take.frames.size());
    vector<float> spread(n);
    auto gap=[&](Pose& p,float distance){
        if(!p.visible||p.anchor[0]||p.anchor[1])return 0.f;
        if(len(p.bone[WRIST_L].o-p.bone[WRIST_R].o)>348)return 0.f;
        V across=unit(p.bone[CHEST].x*V{1,0,1});
        float space=distance;
        for(int i=0;i<4;i++){
            float prev=space;
            for(auto& left:p.finger[0])for(auto& right:p.finger[1]){
                if(len(left[0].xyz-right[0].xyz)>179)continue;
                for(int l=0;l<7;l++)for(int r=0;r<7;r++){
                    Q a=l%2?(.5f*(left[l/2]+left[l/2+1])):left[l/2];
                    Q b=r%2?(.5f*(right[r/2]+right[r/2+1])):right[r/2];
                    V v=a.xyz-b.xyz;
                    float lateral=dot(v,across);
                    float d=sq(a.w+b.w+.94f)-dot(v,v)+sq(lateral);
                    if(d>sq(lateral+space))space=sqrtf(d)-lateral;
                }
            }
            if(space==prev)break;
        }
        return std::min(68.f,space);
    };
    for(int i=0;i<n;i++)
        spread[i]=gap(take.frames[i].actor[role],0);
    // Separating one pair changes the approach of the next. Carry
    // that correction to both sides of the instant of contact.
    for(int pass=0;pass<4;pass++){
        auto old=spread;
        int width=9-pass;
        bool done=true;
        for(int i=0;i<n;i++){
            float amount=0;
            for(int j=std::max(0,i-width+1);j<=std::min(n-1,i+width-1);j++)
                amount=fmaxf(amount,old[j]*ss(width,1,abs(i-j)));
            if(!amount)continue;
            spread[i]=gap(take.frames[i].actor[role],amount);
            if(spread[i]>amount+.01f)done=false;
        }
        if(done)break;
    }
    for(int i=0;i<n;i++)if(spread[i]){
        auto& p=take.frames[i].actor[role];
        float amount=spread[i];
        V across=unit(p.bone[CHEST].x*V{1,0,1});
        float raise=p.bone[WRIST_L].o.y-p.bone[WRIST_R].o.y;
        float share=.334f+.332f*ss(-74,74,raise);
        for(int s:{0,1}){
            Gesture(p,s).shift(across*(amount*(s?share-1:share)),.59f);
            elbowArc(p,s,role==FELIX?1.06f:1.f);
        }
    }
}

} // namespace jf
