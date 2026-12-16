#pragma once
#include "settle.hpp"

namespace jf {
// As the upper corner swings between the hands, carry the sheet
// forward in the same arc as both shoulders. Keep the spread of the
// fingers and the slip of each pad in the sheet's own frame.
inline void transferLetter(Action& a){
    float t=a.time;
    float lead=bump(36.08f,36.49f,36.57f,36.998f,t);
    float extend=bump(36.19f,36.61f,36.68f,37.21f,t);
    float out=bump(36.042f,36.372f,36.97f,37.38f,t);
    if(!out&&!extend&&!lead)return;
    auto& p=a.actor[FELIX];auto& chest=p.bone[CHEST];
    V delta=chest.dir({44*lead,3*extend,66*extend});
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
        V axis=chest.dir(side?V{-.028f,.716f,.697f}:V{-.692f,.437f,.614f});
        V to=unit(mix(unit(from),axis,(side?.676f:.786f)*brace))*len(from);
        V shift=from-to;
        w.o+=shift;
        hand.finger[4][0].xyz+=shift*.47f;
        hand.finger[4][1].xyz+=shift*.16f;
        if(!side){
            // The thumb slips behind the corner while the fingertips are
            // still open on the printed side. Touch only after it clears.
            float pad=1.17f*bell((t-36.737f)/.047f);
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

// In an open gesture June often brings the hands together and then
// sweeps them apart. Preserve the rhythm and the bend of each finger.
// Ease the space between palms in advance of a close pass.
inline void separateHands(Take& take){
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
        spread[i]=gap(take.frames[i].actor[JUNE],0);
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
            spread[i]=gap(take.frames[i].actor[JUNE],amount);
            if(spread[i]>amount+.01f)done=false;
        }
        if(done)break;
    }
    for(int i=0;i<n;i++)if(spread[i]){
        auto& p=take.frames[i].actor[JUNE];
        float amount=spread[i];
        V across=unit(p.bone[CHEST].x*V{1,0,1});
        float raise=p.bone[WRIST_L].o.y-p.bone[WRIST_R].o.y;
        float share=.334f+.332f*ss(-74,74,raise);
        for(int s:{0,1}){
            Gesture(p,s).shift(across*(amount*(s?share-1:share)),.59f);
            elbowArc(p,s,1.f);
        }
    }
}

} // namespace jf
