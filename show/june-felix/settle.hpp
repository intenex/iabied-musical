#pragma once
#include "finger-motion.hpp"
#include "grip.hpp"
#include "hands.hpp"

namespace jf {
// Roll the thumb out from beneath the offer. The pad has to describe
// a tight arc about the paper edge, but the two joints move together.
// Solve both bends in one plane for the existing reach and pad target.
inline void thumbArc(Q (&thumb)[4],V outward,float ratio,float weight){
    if(weight<=0)return;
    V base=thumb[0].xyz,tip=thumb[3].xyz;
    V line=unit(tip-base);
    V pole=unit(outward-line*dot(outward,line));
    float a=len(thumb[1].xyz-base),b=len(thumb[2].xyz-thumb[1].xyz);
    float c=len(tip-thumb[2].xyz),span=len(tip-base);
    float low=0,high=fminf(68.f,72.f/ratio)*deg;
    // At zero curl the three segments align. Increasing the common
    // bend reduces their end-to-end distance monotonically.
    for(int i=0;i<15;i++){
        float m=(low+high)*.5f;
        float reach=hypotf(b+a*cosf(m)+c*cosf(m*ratio),c*sinf(m*ratio)-a*sinf(m));
        if(reach>span)low=m;else high=m;
    }
    float m=(low+high)*.5f,n=m*ratio;
    float tilt=atan2f(c*sinf(n)-a*sinf(m),b+a*cosf(m)+c*cosf(n));
    auto ray=[&](float angle){return line*cosf(angle)+pole*sinf(angle);};
    thumb[1].xyz=mix(thumb[1].xyz,base+a*ray(tilt+m),weight);
    thumb[2].xyz=mix(thumb[2].xyz,tip-c*ray(tilt-n),weight);
}
// A fingertip is oval. Using the bone radius alone can leave a thin
// band of light between a curved pad and the curved paper. Measure
// the posed skin from the distal joint to the tip, then roll the
// distal joint into contact. Preserve the grip's lateral movement.
inline void seatLetter(Action& a,const string& id,Mesh& scratch){
    auto& p=a.actor[FELIX];
    if(!p.visible||!a.prop[LETTER].visible)return;
    float t=a.time;
    bool intro=id=="00",speech=id=="01",flip=id=="17",dawn=id=="19";
    if(!intro&&!speech&&!flip&&!dawn)return;
    auto& page=a.prop[LETTER].model;
    if((dawn&&t>36.61f&&t<36.8f)||(flip&&a.turnPage>35.84f&&a.turnPage<36.01f)){
        // When the pad centre passes the bottom edge, keep the whole
        // pad on its original side until its radius clears the edge too.
        // Otherwise the path between successive frames clips the stock.
        auto& thumb=p.finger[1][4];
        V tip=page.local(thumb[3].xyz);
        float clear=ss(1,-5,tip.y)*ss(-20,-11,tip.y);
        float side=dawn?1.f:-1.f;
        V delta=page.z*(side*clear*fmaxf(0,10.38f-side*tip.z));
        thumb[2].xyz+=delta*.54f;
        thumb[3].xyz+=delta;
    }
    if(dawn&&t>36.54f&&t<36.875f){
        // The thumb traces an arc around the lower corner as it clears
        // the page. Keep the middle finger in contact through landing.
        auto& thumb=p.finger[1][4];
        float phase=t*30-1101;
        V turn=page.dir({0,2.18f*bell(phase/.814f)-.57f*bell((phase-1.28f)/.64f),
                         .59f*bell(phase/.76f)-2.01f*bell((phase-1.23f)/.77f)});
        thumb[2].xyz+=turn*.56f;
        thumb[3].xyz+=turn;
    }
    if(dawn&&t>36.5f&&t<37.04f){
        float f=t*30;
        V pole=mix(V{.62f,-.38f,1},V{.6f,-.67f,-.72f},ss(1100,1108,f));
        thumbArc(p.finger[1][4],page.dir(pole),1.53f-.68f*ss(1097,1106,f),
                 bump(1095,1100,1105,1111,f));
    }
    if(dawn&&t>36.857f){
        // The moving pose is filtered across the impact. Seat the
        // first corner on the wood while the far edge is still flexing,
        // and let his fingertips follow only until the hand lifts.
        float low=1e6f;
        for(float x:{-105.f,105.f})for(float y:{0.f,297.f}){
            float z=pageSurface(x,y,a.curl)+.18f;
            low=std::min(low,page.at({x,y,z}).y);
        }
        float touch=(630.02f-low)*ss(36.857f,36.932f,t);
        page.o.y+=touch;
        if(t<37.028f)Gesture(p,1).shift(Y*(touch*ss(37.028f,36.977f,t)));
    }
    for(int side=0;side<2;side++){
        float load=0;
        if(intro)load=side;
        if(speech)load=side?ss(28.289f,28.158f,t):bump(9.015f,9.245f,15.68f,15.93f,t);
        if(flip)load=side?ss(34.617f,34.797f,t):ss(35.606f,35.79f,a.turnPage);
        if(dawn&&side)load=ss(36.798f,36.672f,t);
        if(load<=0)continue;
        scratch.reset();
        Hand hand(scratch,p,Head(FELIX,p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,side);
        hand.sweep();
        for(int d:{4,1,0}){
            auto& digit=p.finger[side][d];
            V tip=page.local(digit[3].xyz);
            if(fabsf(tip.z)>16||fabsf(tip.x)>104||tip.y<1||tip.y>296)continue;
            size_t first=scratch.v.size();
            hand.finger(d);
            float sign=tip.z>0?1.f:-1.f;
            float dist=1000;
            for(size_t j=first+25*(highDetail?50:30);j<scratch.v.size();j++){
                V pt=page.local(scratch.v[j].p.xyz);
                if(fabsf(pt.x)>105||pt.y<0||pt.y>297)continue;
                dist=std::min(dist,sign*(pt.z-pageSurface(pt.x,pt.y,a.curl))-.18f);
            }
            // Ease off over a few millimetres. A hard release would pop
            // the index finger away from the paper on the pullback.
            if(dist>=3.92f)continue;
            float force=(d==0?.64f:1.f)*ss(3.92f,1.33f,dist);
            V correction=-sign*page.z*(load*force*std::clamp(dist+.034f,-1.9f,1.9f));
            digit[2].xyz+=correction*.58f;
            digit[3].xyz+=correction;
        }
    }
}

// Convert the original curled-hand listening pose to contact on the
// underside of the jaw. Its original wrist target was fitted to a puppet
// with a longer muzzle. Read curl in hand space before any projection.
inline float listen(Action& a){
    auto& f=a.actor[FELIX];
    if(!f.visible||f.bone[HIPS].o.y>549)return 0;
    Gesture hand(f,1);
    if(hand.wrist.z.y<.07f)return 0;
    float curl=0;
    for(int k=0;k<4;k++){
        auto& d=hand.finger[k];
        curl+=.25f*dot(d[3].xyz-d[0].xyz,hand.wrist.z);
    }
    float raise=hand.wrist.o.y-f.bone[UPPER_R].o.y;
    float w=ss(52,-25.86f,curl)*ss(-139,-7,raise)*ss(.07f,.76f,hand.wrist.z.y);
    if(w<=.0001f)return 0;
    auto h=f.skull(FELIX);
    Frame head=f.bone[HEAD],body=f.bone[CHEST];
    // The first two knuckles take the weight at slightly different
    // heights as he rolls his head. Let his elbow swing out to the side.
    float drift=sinf(a.time*1.81f)*.65f+.35f*sinf(a.time*3.6f);
    V to=h.at({-16.5f+2.58f*drift,-111.f-10.56f*f.e.jaw,73.9f+1.41f*drift});
    Frame base=Frame::look({},head.dir({.183f,1,-.606f+.071f*drift}),head.z-head.x*.215f);
    base.o=to-base.dir({15,-9,79});
    // The fist flattens as he sets it down and curls as he transfers
    // weight to the knuckles. Follow the actual crest of the bent middle
    // phalanx, including the few frames when the hand starts to open.
    float support=std::clamp((raise-37)*.111f,-4.15f,5.44f);
    base.o+=body.z*(48*sinf(w*pi))+head.y*(support*ss(-52,0,raise));
    hand.solve(base,w,body.dir({-.28f,-1,.85f}));
    hand.shape(4,w,{25,-6,11},{40,-15,35},{50,-22,56},{47,-35,69});
    return w;
}

// Keep the upper and lower arm close to the bind lengths as hands are
// redirected. When a prop is just beyond reach the clavicle follows it,
// then the elbow bends in the plane of the character's original stroke.
inline void elbowArc(Pose& p,int i,float scale){
    auto W=i?WRIST_R:WRIST_L;
    auto& root=p.bone[W-2].o;
    auto& elbow=p.bone[W-1].o;
    auto& w=p.bone[W].o;
    float arm=187*scale;
    float upper=len(root-elbow),lower=len(w-elbow);
    float error=std::max(fabsf(upper-arm),fabsf(lower-arm));
    float weight=ss(.018f,.124f,error/arm);
    if(weight<=0)return;
    float distance=len(w-root);
    V line=unit(w-root);
    float pull=std::max(0.f,distance-arm*2.004f)*.81f;
    root+=line*std::min(22.f*scale,pull*weight);
    distance=len(w-root);
    V center=(w+root)*.5f;
    V swing=(elbow-center)-line*dot(elbow-center,line);
    float radius=sqrtf(fmaxf(sq(arm)-.25f*sq(distance),sq(13.5f*scale)));
    V goal=center+unit(swing,-Y)*radius;
    elbow=mix(elbow,goal,weight);
}

// Project the facing surfaces into the head's horizontal plane. One
// height per cell suffices because the fist approaches from below.
struct SupportPatch {
    static constexpr int n=101;
    float height[n*n];
    float sign;
    SupportPatch(float s):sign(s){std::fill_n(height,n*n,-1000.f);}
    void triangle(V a,V b,V c){
        auto map=[&](V v){return V{50+1.45f*v.x,sign*v.y,1.45f*v.z-27};};
        a=map(a);b=map(b);c=map(c);
        auto lo=simd_min(a,simd_min(b,c)),hi=simd_max(a,simd_max(b,c));
        int x0=std::max(0,int(ceilf(lo.x))),x1=std::min(n-1,int(floorf(hi.x)));
        int z0=std::max(0,int(ceilf(lo.z))),z1=std::min(n-1,int(floorf(hi.z)));
        if(x1<x0||z1<z0)return;
        b-=a;c-=a;
        float det=b.x*c.z-b.z*c.x;
        if(fabsf(det)<1.e-7f)return;
        for(int z=z0;z<=z1;z++)for(int x=x0;x<=x1;x++){
            float u=((x-a.x)*c.z-(z-a.z)*c.x)/det;
            float v=((z-a.z)*b.x-(x-a.x)*b.z)/det;
            if(u<0||v<0||u+v>1)continue;
            auto& highest=height[z*n+x];
            highest=fmaxf(highest,a.y+b.y*u+c.y*v);
        }
    }
};

// A curled fist has its high point between bones. Solve against the
// fitted chin, including its movement on quiet consonants. The underside
// of the chin shares the same contour and pole as Head::shell.
inline float chinGap(const Pose& p,Mesh& surface){
    Head face(FELIX,p.e,p.convergence);face.tissue=p.tissue;
    Frame head=p.skull(FELIX);
    float scale=len(head.y);
    SupportPatch jaw(-1),knuckles(1);
    constexpr int segments=48;
    V ring[2][segments+1];
    for(int row=0;row<=14;row++){
        float t=row*1.5f/54.f;
        float y=mix(-112.999f,face.mouthY,mix(t,.5f-.5f*cosf(t*pi),.61f));
        V *a=ring[row%2],*b=ring[1-row%2];
        for(int i=0;i<=segments;i++){
            float angle=tau*float(i)/segments-pi;
            a[i]=face.fitted(face.skin(angle,y,false,false).p.xyz);
            if(i&&row){
                jaw.triangle(b[i-1],b[i],a[i]);
                jaw.triangle(b[i-1],a[i],a[i-1]);
            }
        }
    }
    surface.reset();
    float width=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f;
    Hand(surface,p,face,width,1).build();
    for(auto& vertex:surface.v)vertex.p.xyz=head.local(vertex.p.xyz)/sq(scale);
    auto point=[&](int k){return surface.v[surface.tri[k]].p.xyz;};
    for(int k=0;k<int(surface.tri.size());k+=3){
        auto a=point(k),b=point(k+1),c=point(k+2);
        if(a.y<-143&&b.y<-143&&c.y<-143)continue;
        knuckles.triangle(a,b,c);
    }
    float gap=24;
    for(int i=0;i<SupportPatch::n*SupportPatch::n;i++)
        gap=fminf(gap,-scale*(jaw.height[i]+knuckles.height[i]));
    return gap;
}

// Before putting his weight on his fist Felix brakes with the elbow.
// Follow the approach in head space so the fingers do not coast through
// the jaw. Keep the sustained, speech-driven contact exactly as played.
inline void easeBrace(Take& take,const vector<float>& support,Mesh& surface){
    const int n=int(take.frames.size());
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[FELIX];};
    vector<V> wrist(n);
    vector<float> weight(n);
    for(int i=0;i<n;i++){
        auto& p=pose(i);
        if(!p.visible)continue;
        Frame h=p.skull(FELIX);
        wrist[i]=h.local(p.bone[WRIST_R].o)/dot(h.x,h.x);
    }
    for(int i=2;i<n-2;i++){
        if(support[i]<.64f||!pose(i).visible)continue;
        int from=i-1,to=i+1;
        if(!pose(from).visible||!pose(to).visible)continue;
        float abrupt=len(wrist[from]+wrist[to]-2*wrist[i]);
        float brake=ss(6,19,abrupt)*ss(.016f,.12f,fabsf(support[to]-support[from]));
        if(brake>0)for(int j=std::max(3,i-4);j<=std::min(n-4,i+4);j++)
            weight[j]=fmaxf(weight[j],brake*ss(5,1,abs(j-i)));
    }
    for(int i=3;i<n-3;++i){
        if(!weight[i]||support[i]<.1f||!pose(i).visible)continue;
        // A seven-frame binomial filter, centred at zero displacement.
        V shift={};
        for(int j=-3;j<=3;j++){
            if(!j||!pose(i+j).visible)continue;
            float w=abs(j)==1?15:abs(j)==2?6:1;
            shift+=(wrist[i+j]-wrist[i])*w;
        }
        auto& p=pose(i);
        Gesture hand(p,1);
        Frame h=p.skull(FELIX);
        V step=h.dir(shift)*(weight[i]*(.95f/64));
        if(len(step)<.03f)continue;
        hand.shift(step,.55f);
        if(support[i]>.67f){
            float gap=chinGap(p,surface);
            if(gap<-.21f)hand.shift(unit(h.y)*(gap+.21f),.55f);
        }
        elbowArc(p,1,1.06f);
    }
}

// Let the ends of the folded fingers settle on the soft part of the
// palm. The knuckles and their support under the chin stay in place.
inline void restPads(Pose& p){
    auto& finger=p.finger[1];
    Frame palm=Hand::plane(p,1);
    float size=finger[1][0].w/8.61f;
    for(int j=0;j<4;j++){
        auto& d=finger[j];
        V at=d[1].xyz;
        V mid=d[2].xyz-at,end=d[3].xyz-d[2].xyz;
        float active=ss(4,17,dot(d[0].xyz-d[3].xyz,palm.z)/size)*
            ss(6,15,-dot(mid+end,palm.z)/size)*ss(13,23,-dot(at-palm.o,palm.y)/size);
        if(active==0)continue;
        constexpr float stop[]={18.4f,18.6f,19.15f,17.55f};
        float depth=stop[j]*size;
        V axis=unit(cross(at-d[0].xyz,mid),palm.x);
        if(dot(axis,palm.x)<0)axis=-axis;
        float contact=-depth-dot(at-palm.o,palm.y);
        float delta=dot(mid+end,palm.y)-contact;
        float target=dot(mid+end,palm.y)-.5f*(delta+hypotf(delta,1.f))*ss(-3,.75f,delta);
        // Solve for the tip height, sharing the extension across the
        // two hinges. Keep the lengths and the original bend plane.
        float angle=0;
        for(int i=0;i<4;i++){
            V a=rot(mid,axis,-angle),b=rot(end,axis,-1.63f*angle);
            float speed=dot(cross(axis,a+1.63f*b),palm.y);
            angle=std::clamp(angle+(dot(a+b,palm.y)-target)/fmaxf(speed,8.f),0.f,.66f);
        }
        angle*=active;
        d[2].xyz=at+rot(mid,axis,-angle);
        d[3].xyz=d[2].xyz+rot(end,axis,-1.63f*angle);
    }
}
// The bracing knuckles stay under the front curve of the chin. Let the
// weight roll onto the first joint. Make room for the folded thumb
// between the shirt and the fist as he lowers his head.
inline void chinSeat(Pose& p,float weight,Mesh& surface){
    if(weight<.4f)return;
    Gesture hand(p,1);
    Frame chest=p.bone[CHEST];
    auto& w=hand.wrist;
    V base=hand.finger[1][1].xyz;
    float low=chest.local(base).z;
    float amount=ss(.4f,.96f,weight);
    float arc=std::clamp(138.f-low,4.f,33.f)*amount;
    V lead=chest.z*(arc*.82f);
    V axis=chest.z;
    // As he props his chin further in, let the palm follow the
    // forearm about the knuckle that bears the weight.
    float cant=-(.342f+.543f*ss(-118,-47,chest.local(base).x))*amount;
    auto turn=[&](V v){return rot(rot(rot(v,axis,cant),chest.y,.119f*amount),chest.x,-.071f*amount);};
    V to=base+turn(w.o-base)+lead;
    hand.move({to,turn(w.x),turn(w.y),turn(w.z)},.59f);
    if(weight>.688f){
        float gap=chinGap(p,surface);
        float pressure=ss(.816f,.99f,weight);
        float travel=std::clamp(gap+.291f*pressure,-24.f,10.f*pressure);
        float contact=ss(.688f,.855f,weight)*ss(24,11,gap);
        hand.shift(p.bone[HEAD].y*(travel*contact));
    }
    V shoulder=p.bone[UPPER_R].o,ray=unit(w.o-shoulder);
    V center=mix(shoulder,w.o,.5f);
    V pole=chest.dir({-.162f,-1,1.103f});
    V goal=center+unit(pole-ray*dot(ray,pole))*root(sq(187*1.06f)-sq(len(w.o-center)));
    hand.elbow.o=mix(hand.elbow.o,goal,.574f*amount);
    elbowArc(p,1,1.06f);
}

// A projected distance solve after blending hand shapes. Bounds allow
// for pad compression, relaxed fingers and variation among the cast.
inline void projectHand(Pose& p,int i){
    auto& f=p.finger[i];
    Frame w=p.bone[i?WRIST_R:WRIST_L];
    float size=f[1][0].w/8.61f;
    constexpr float bone[][3]={{31,20,16},{33,22,17},{31,20,16},{25,16,14},{27,25,21}};
    auto bound=[](Q& a,Q& b,float lo,float hi,float part,V axis){
        V d=b.xyz-a.xyz;
        float l2=dot(d,d);
        if(l2>=lo*lo&&l2<=hi*hi)return;
        float l=sqrtf(l2);
        V adjust=(l>.01f?d/l:axis)*(std::clamp(l,lo,hi)-l);
        a.xyz-=adjust*part;
        b.xyz+=adjust*(1-part);
    };
    for(int k=0;k<5;k++){
        for(int j=2;j>=0;j--){
            float l=bone[k][j]*size;
            bound(f[k][j],f[k][j+1],.899f*l,1.121f*l,j==0?.079f:j==1?.36f:.57f,w.z);
        }
        for(int j=0;j<3;j++){
            float l=bone[k][j]*size;
            bound(f[k][j],f[k][j+1],.895f*l,1.125f*l,j==0?.091f:.316f,w.z);
        }
        if(k>0&&k<4)for(int j=0;j<4;j++){
            Q& a=f[k-1][j];Q& b=f[k][j];
            float l=(a.w+b.w)*.915f;
            bound(a,b,l,1000,.5f,w.x*(i?-1.f:1.f));
            if(j>=2){
                // An earlier knuckle can meet the neighbouring tip in
                // a staggered release. Keep their silhouettes separate.
                Q& c=f[k-1][j-1]; Q& d=f[k][j-1];
                bound(c,b,(c.w+b.w)*.967f,1000,.36f,w.x*(i?-1.f:1.f));
                bound(a,d,(a.w+d.w)*.967f,1000,.64f,w.x*(i?-1.f:1.f));
            }
        }
    }
    for(int j=1;j<=3;j++){
        // Keep a trailing fingertip clear of the preceding knuckle.
        if(j==1)for(int k=1;k<4;k++){
            auto& a=f[k-1][1];auto& b=f[k][3];
            bound(a,b,(a.w+b.w)*.954f,1000,.18f,w.x*(i?-1.f:1.f));
        }
        for(int n=0;n<4;n++)for(int k=2;k<=3;k++){
            auto& a=f[n][j];auto& b=f[4][k];
            bound(a,b,(a.w+b.w)*.964f,1000,.118f,-w.y);
        }
    }
}
// Let the elbow swing on the shoulder-to-wrist axis before asking
// the wrist to give up contact. Preserve both bone lengths. The only
// remaining degree of freedom is the angle around that axis.
inline void supportGrip(Pose& p,int side,float weight){
    Gesture hand(p,side);
    V root=p.bone[side?UPPER_R:UPPER_L].o;
    V w=hand.wrist.o;
    V v=unit(w-root);
    V tip=unit((hand.finger[1][0].xyz+hand.finger[2][0].xyz)*.5f-w);
    V fore=unit(w-hand.elbow.o);
    float engage=ss(.619f,.139f,dot(tip,fore))*weight;
    if(engage<.0001f)return;
    V c=root+dot(hand.elbow.o-root,v)*v;
    V radial=hand.elbow.o-c;
    V target=v*dot(tip,v)-tip;
    float range=len(target);
    if(range<.01f)return;
    float cosine=dot(unit(radial),target/range);
    float sine=dot(cross(unit(radial),target/range),v);
    float offset=atan2f(sine,cosine);
    float arc=std::clamp(offset,-1.076f,1.076f)*ss(.03f,.26f,range);
    hand.elbow.o=c+rot(radial,v,arc*engage);
}
inline void wristArc(Pose& p,int i){
    Gesture hand(p,i);
    V middle=(hand.finger[1][0].xyz+hand.finger[2][0].xyz)*.5f;
    V fore=unit(hand.wrist.o-hand.elbow.o);
    V palm=unit(middle-hand.wrist.o);
    float bend=dot(palm,fore);
    if(bend>=.373f)return;
    float angle=acosf(std::clamp(bend,-1.f,1.f));
    float adjust=(angle-1.137f)*ss(.373f,-.133f,bend);
    V axis=unit(cross(palm,fore),hand.wrist.x);
    auto rotate=[&](V v){return rot(v,axis,adjust);};
    // Pivot at the first row of knuckles. Much of the hand remains
    // against the object while the forearm rolls back toward neutral.
    float fixed=p.anchor[i];
    V pivot=mix(hand.wrist.o,middle,.646f+.354f*fixed);
    auto old=hand.wrist;
    Frame goal{pivot+rotate(old.o-pivot),rotate(old.x),rotate(old.y),rotate(old.z)};
    // On a solid handle, roll the heel of the palm under the
    // forearm. Leave the knuckles and pads on the object.
    if(fixed>0){
        auto relaxed=shortTurn(old,goal,1-fixed);
        hand.move(relaxed,.13f);
        hand.elbow.o+=.13f*(goal.o-hand.wrist.o);
        hand.wrist=goal;
    }else hand.move(goal,.13f);
}
// A velocity-dependent temporal kernel for the broadest arm swings.
// Look ahead and behind a few frames so an accent has an anticipation
// and a follow-through. In particular, keep the arm swinging while
// someone crosses the room, rather than changing direction on one frame.
struct Swing {
    float mixIn[4][2]{},turn[4]{};
};
inline vector<Swing> swingTimes(const vector<Action>& frames,const string& id){
    int size=int(frames.size());
    vector<Swing> amount(size);
    for(int n=1;n<size;n++){
        auto& left=frames[n-1];auto& right=frames[n];
        for(int j=0;j<4;j++)if(left.actor[j].visible&&right.actor[j].visible)
        for(int i=0;i<2;i++){
            auto& a=left.actor[j];auto& b=right.actor[j];
            auto joint=i?WRIST_R:WRIST_L;
            float speed=len(b.bone[joint].o-a.bone[joint].o);
            for(int k=0;k<5;k++)speed=std::max(speed,len(b.finger[i][k][3].xyz-a.finger[i][k][3].xyz));
            float v=ss(46,122,speed);
            if(v==0)continue;
            for(int k=std::max(0,n-12);k<std::min(size,n+12);k++){
                float f=ss(12,4,fabsf(k-n+.5f));
                float& m=amount[k].mixIn[j][i];
                m=std::max(m,v*f);
            }
        }
    }
    // An angular corner in the walk pulls the suspended hand along
    // with the shoulder. Share the turn across the upper body. Keep
    // planted feet and weight transfer on their original marks.
    for(int i=2;i<size-2;i++)for(int j=0;j<2;j++){
        auto at=[&](int d)->const Pose&{return frames[i+d].actor[j];};
        if(!at(0).visible||!at(-2).visible||!at(2).visible)continue;
        float walking=ss(554,684,at(0).bone[HIPS].o.y);
        if(!walking||(id=="01"&&i<871))continue;
        bool loaded=j==FELIX&&((id=="15"&&i<133)||(id=="10"&&i>=902&&i<1044));
        float bend=0;
        for(auto joint:{CHEST,UPPER_R,UPPER_L}){
            auto p=[&](int q){return at(q).bone[joint].o;};
            bend=fmaxf(bend,.25f*len(p(2)+p(-2)-2*p(0)));
        }
        float v=walking*ss(4.2f,15.1f,bend);
        if(v==0)continue;
        for(int k=std::max(0,i-16);k<=std::min(size-1,i+16);k++){
            float part=ss(17,5,abs(k-i))*v;
            amount[k].turn[j]=fmaxf(amount[k].turn[j],part);
            for(int h:{0,1}){
                if(loaded&&h==(id=="15"?1:0))continue;
                auto& w=amount[k].mixIn[j][h];
                w=fmaxf(w,part*.947f);
            }
        }
    }
    return amount;
}
// The original switch cue starts on the click. Anticipate it with a
// curved reach, leading with the elbow and unrolling the index last.
inline void reachSwitch(Take& take){
    if(take.id!="10"&&take.id!="13")return;
    bool off=take.id=="10";
    float click=off?44.75f:4.12f;
    float up=-.694f,down=off?.454f:.682f;
    auto from=take.sec(click+up).actor[JUNE];
    auto pressing=take.sec(click).actor[JUNE];
    auto retreat=take.sec(click+down).actor[JUNE];
    for(auto& a:take.frames){
        float u=a.time-click;
        if(u<up||u>down)continue;
        const Pose& start=u<0?from:retreat;
        float t=u<0?ss(up,-.06f,u):ss(down,off?.068f:.161f,u);
        float bend=t*(1-t)*4;
        Gesture hand(a.actor[JUNE],1);
        Frame rest=start.bone[WRIST_R],end=pressing.bone[WRIST_R];
        auto qa=simd_quaternion(simd_matrix(rest.x,rest.y,rest.z));
        auto qb=simd_quaternion(simd_matrix(end.x,end.y,end.z));
        auto q=simd_slerp(qa,qb,t);
        V arc=u<0?V{-42,61,-33}:V{-14,38,47};
        hand.wrist=Frame{mix(rest.o,end.o,t)+arc*bend,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
        float lead=t+bend*(u<0?.082f:-.032f);
        hand.elbow.o=mix(start.bone[ELBOW_R].o,pressing.bone[ELBOW_R].o,lead);
        HandShape open,fist;
        open.read(start.finger[1],rest);fist.read(pressing.finger[1],end);
        HandShape::between(open,fist,t,ss(.183f,.957f,t)).write(hand.finger,hand.wrist);
    }
}
// The plate is recessed. Meet the high end from in front, then pull
// away before the index sweeps past the opposite end. Work on the posed
// hand so neither wrist damping nor the finger joints undo the contact.
inline void pressSwitch(Take& take,Mesh& skin){
    const bool off=take.id=="10";
    if(!off&&take.id!="13")return;
    const float click=off?44.75f:4.12f, release=off?.064f:.10f;
    const float peak=off?.194f:.282f, end=off?.38f:.526f;
    const int start=std::max(0,int((click-.52f)*take.fps));
    const int n=std::min(int(take.frames.size()),int((click+end+.18f)*take.fps))-start;
    if(n<=0)return;
    vector<V> initial(n),path(n),next(n);
    vector<float> mobility(n);
    for(int i=0;i<n;i++){
        auto& a=take.frames[start+i];
        float u=a.time-click;
        auto& p=a.actor[JUNE];
        Gesture h(p,1);
        V tip=h.finger[0][3].xyz;
        initial[i]=mix(h.wrist.o,tip,.56f);
        float rise=bump(-.336f,-.169f,-.169f,-.073f,u);
        float lift=bump(release,peak,peak,end,u);
        path[i]=initial[i]+X*(30*rise+(off?33:51)*lift);
        float press=bump(-.184f,-.073f,release,.222f,u);
        if(press>0){
            Frame face=wallSwitch(a.lamp);
            skin.reset();
            Hand hand(skin,p,Head(JUNE,p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,1);
            hand.sweep();
            size_t first=skin.v.size();
            hand.finger(0);
            float pad=0;
            for(size_t j=first;j<skin.v.size();j++)
                pad=fmaxf(pad,dot(tip-skin.v[j].p.xyz,face.z));
            // Allow a fraction of a millimetre for pad compression.
            V target=face.at({0,off?-14.f:14.f,6.f+pad-.16f});
            path[i]+=(target-tip)*press;
        }
        mobility[i]=bump(-.412f,-.318f,end-.018f,end+.076f,u)*
                    (1-bump(-.116f,-.073f,release,release+.04f,u));
    }
    // Minimize change in velocity between the fixed keys. Each pass
    // follows the gradient of the squared second differences of the
    // hand path. The frames riding the switch have zero mobility.
    next=path;
    for(int pass=0;pass<60;pass++){
        for(int i=2;i<n-2;i++)if(mobility[i]){
            V gradient=path[i-2]+path[i+2]-4*(path[i-1]+path[i+1])+6*path[i];
            next[i]=path[i]-.054f*mobility[i]*gradient;
        }
        path.swap(next);
    }
    for(int i=0;i<n;i++)if(len(path[i]-initial[i])>.0001f){
        auto& p=take.frames[start+i].actor[JUNE];
        Gesture(p,1).shift(path[i]-initial[i],.43f);
        elbowArc(p,1,1);
    }
}
// Felix stands on the latch side of the open door. He can only
// reach the lever on the hall face. Hook the pads around it in its
// rotating frame and open his fingers before the door swings clear.
inline void latch(Action& a){
    if(a.time>33.11f)return;
    auto& p=a.actor[FELIX];
    float t=a.time;
    a.door*=.964f+.008f*sinf(t*1.184f)+.004f*sinf(t*2.79f);
    Frame lever=outsideLever(a.door);
    float open=ss(32.51f,32.782f,t);
    float off=ss(32.69f,32.91f,t);
    Grip hold(p,lever,0,V{});
    hold.amount=1-ss(32.759f,33.086f,t);
    float up=21*off;
    float pull=57*off;
    auto release=lever*Frame::look({1,44+up,-68-pull},Z-.295f*Y,Y);
    Gesture palm(p,0);
    palm.move(shortTurn(palm.wrist,release,hold.amount),.34f);
    hold.follow(release);
    for(int j=0;j<4;j++){
        float x=-26.1f+j*17.3f,shorten=j==3?6:0;
        hold.bend(j,{x,28+up,-3-shorten-pull},
                  {x,10+up+13*open,22-shorten*.43f-pull},
                  {x,-12+up+31*open,20+24*open-shorten*.42f-pull},
                  {x,-22+up+39*open,5+53*open-shorten-pull});
    }
    hold.bend(4,{-20,25+up,-53-pull},{-28,12+up,-34-pull},
              {-31,-5+up,-25-pull-7*open},{-27,-18+up,-14-pull-15*open});
    auto& elbow=p.bone[ELBOW_L];
    V line=unit(hold.wrist.o-p.bone[UPPER_L].o);
    V out={-.78f,-.91f,-.31f};
    elbow.o=mix(elbow.o,(p.bone[UPPER_L].o+hold.wrist.o)*.5f+unit(out-line*dot(line,out))*98,hold.amount);
}
// The arm solver can rotate the palm after the thumb has been keyed
// around the bottom edge of a page. Resolve the last joint in page
// coordinates, including the rounded path that a pad takes off the edge.
inline void pinchContacts(Action& a){
    auto& f=a.actor[FELIX];
    if(!f.visible)return;
    if(a.prop[LETTER].visible&&a.turnPage>0&&a.turnPage<36.54f&&
       (a.turnPage>35.55f||a.time<34.89f)){
        auto page=a.prop[LETTER].model;
        auto& thumb=f.finger[1][4];
        for(int k=2;k<4;k++){
            auto& q=thumb[k];
            V v=page.local(q.xyz);
            if(v.z>4.1f||v.y< -q.w||fabsf(v.x)>105+q.w)continue;
            V edge=v-simd_clamp(v,V{-105,0,0},V{105,297,0});
            edge.z=fminf(-.48f,edge.z);
            V n=unit(edge,-Z);
            float d=dot(n,V{edge.x,edge.y,v.z});
            q.xyz+=page.dir(n)*fmaxf(0,q.w+.88f-d)*ss(4.1f,.09f,v.z);
        }
    }
    // As the thumb changes sides it has to pass completely below
    // the bottom edge first. Account for the round distal pad.
    if(a.verso&&a.prop[LETTER].visible&&a.time>34.f){
        Frame doc=a.prop[LETTER].model;
        auto& finger=f.finger[1][4];
        auto& tip=finger[3];
        V pos=doc.local(tip.xyz);
        if(fabsf(pos.x)<105+tip.w&&pos.y<0&&pos.y>-16){
            float x=pos.z-pageSurface(pos.x,0,a.curl);
            float pass=root(sq(tip.w+1.34f)-sq(x));
            float out=fmaxf(0,pos.y+pass)*ss(.1f,-3.f,pos.y);
            tip.xyz-=doc.y*out;
            finger[2].xyz-=doc.y*(.38f*out);
        }
    }
    // Once the letter is flat on the table its edge still stands
    // proud of the wood. Let the little finger ride over that edge.
    if(a.prop[LETTER].visible&&a.time>37&&a.turnPage<0&&!a.verso){
        auto page=a.prop[LETTER].model;
        if(page.z.y>.99f&&fabsf(page.o.y-631.5f)<2.f)
        for(auto& digit:f.finger[1])for(auto& q:digit){
            V v=page.local(q.xyz);
            if(v.z>=q.w+2.2f||v.z<0)continue;
            float edge=fmaxf(fabsf(v.x)-105,fabsf(v.y-148.5f)-148.5f);
            float top=pageSurface(v.x,v.y,a.curl)+q.w+.29f;
            q.xyz+=page.z*(ss(q.w,0,edge)*fmaxf(0,top-v.z));
        }
    }
    // Pressure on the rounded edge as Felix rolls the handset.
    if(a.prop[PHONE].visible){
        Frame cell=a.prop[PHONE].model.offset({0,4.5f,0});
        if(len(cell.o-f.bone[WRIST_R].o)<261){
            auto project=[&](Q q)->V{
                V v=cell.local(q.xyz);
                V core={32.58f,.08f,73.08f};
                V d=v-simd_clamp(v,-core,core);
                float l=len(d);
                if(l<.001f)return V{};
                // Skin is deeper at the pad than its skeletal capsule.
                // Leave room for the camera bump as the hand turns.
                float lens=ss(34,15,fabsf(v.x-17))*ss(29,10,fabsf(v.z-52));
                float extra=ss(1,-3,d.y)*(1.24f+4.34f*lens);
                float need=q.w+4.33f+extra;
                return l<need?cell.dir(d)*(need/l-1):V{};
            };
            for(auto& digit:f.finger[1]){
                for(auto& q:digit)q.xyz+=project(q);
                for(int k=1;k<4;k++){
                    V push=project((digit[k]+digit[k-1])*.5f);
                    digit[k-1].xyz+=push;
                    digit[k].xyz+=push;
                }
            }
        }
    }
}
// Roll the elbow about the shoulder-wrist line. This keeps both
// arm lengths exact while making room for the rim under a rolled cuff.
inline void clearCrate(Pose& p,int i,Frame box){
    Gesture hand(p,i);
    V v=box.local(hand.wrist.o);
    float sign=i?1:-1;
    float near=ss(149,195,sign*v.x)*ss(285,209,sign*v.x)
        *ss(246,191,v.y)*ss(201,127,fabsf(v.z));
    if(near<=0)return;
    V root=p.bone[i?UPPER_R:UPPER_L].o;
    V line=unit(hand.wrist.o-root);
    V pole=box.x*sign;
    V elbow=hand.elbow.o;
    V ctr=root+dot(elbow-root,line)*line;
    V radius=elbow-ctr;
    V goal=unit(pole-line*dot(pole,line));
    float amount=ss(255,183,sign*box.local(elbow).x)*near;
    V swing=unit(mix(unit(radius),goal,amount),goal);
    hand.elbow.o=ctr+len(radius)*swing;
}
// The middle of a phalanx must also round the corner of the carton.
// Split corrections over both endpoints to keep the joint supple.
inline void crateRim(Action& a){
    auto& box=a.prop[BOX];
    if(!box.visible||!a.actor[JUNE].visible)return;
    for(auto& h:a.actor[JUNE].finger){
        auto& d=h[4];
        for(int k=1;k<4;k++){
            Q m=(d[k]+d[k-1])*.5f;
            V v=box.model.local(m.xyz);
            if(fabsf(v.x)<160||fabsf(v.z)>145||v.y<190)continue;
            V edge=v-simd_clamp(v,V{-179,0,-139},V{179,219,139});
            float l=len(edge);
            if(l>0&&l<1+m.w){
                V delta=box.model.dir(edge)*((1+m.w)/l-1);
                d[k-1].xyz+=delta;
                d[k].xyz+=delta;
            }
        }
    }
}
// When Felix turns his palm over on the way in or out, the extended
// fingertips need to go around the outside of the glass. Rotate the
// palm earlier than the reach. Keep the fingertips in that moving frame
// and let the last joints close as the wrist settles against the glass.
inline void aroundGlass(Take& take){
    // The first two conversations take his open hand past the glass
    // before he means to touch it. Route the palm around the rim so
    // the last joint of a single finger never has to dodge the glass.
    if(take.id=="01"||take.id=="02"){
        for(auto& a:take.frames){
            if(!a.prop[TUMBLER].visible||!a.actor[FELIX].visible)continue;
            auto& glass=a.prop[TUMBLER].model;
            float f=a.time*take.fps;
            V arc=take.id=="01"?V{6,0,-9}*bump(1542,1575,1625,1660,f)
                               :V{11,6,-3}*bump(1281,1304,1324,1343,f);
            if(dot(arc,arc)>0)Gesture(a.actor[FELIX],0).shift(glass.dir(arc));
        }
    }
    if(take.id!="01"&&take.id!="13")return;
    auto arc=[&](int rest,int grasp,bool flat){
        if(std::max(rest,grasp)>=int(take.frames.size()))return;
        auto& free=take.at(rest).actor[FELIX];
        auto& close=take.at(grasp).actor[FELIX];
        Frame a=free.bone[WRIST_L],b=close.bone[WRIST_L];
        auto r=simd_quaternion(simd_matrix(a.x,a.y,a.z));
        auto s=simd_quaternion(simd_matrix(b.x,b.y,b.z));
        int step=rest<grasp?1:-1;
        for(int i=rest+step;i!=grasp;i+=step){
            float t=float(i-rest)/(grasp-rest);
            float u=smooth(t),roll=ss(.015f,.857f,t);
            auto q=simd_slerp(r,s,roll);
            V bow=flat?V{79,26,-12}:V{43,24,5};
            Frame frame{mix(a.o,b.o,u)+bow*(4*u*(1-u)),simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
            Gesture hand(take.frames[i].actor[FELIX],0);
            hand.elbow.o=mix(free.bone[ELBOW_L].o,close.bone[ELBOW_L].o,u)+V{28,6,27}*(4*u*(1-u));
            hand.wrist=frame;
            for(int j=0;j<5;j++)for(int k=0;k<4;k++){
                V p=a.local(free.finger[0][j][k].xyz),d=b.local(close.finger[0][j][k].xyz);
                float closeAt=ss(.1f+.069f*k,.862f+.038f*k,t);
                if(j==4)closeAt=ss(.013f,.894f,t);
                V f=mix(p,d,closeAt);
                f.y+=float(k)*(j==4?-2.4f:3.65f)*4*closeAt*(1-closeAt);
                hand.finger[j][k].xyz=frame.at(f);
            }
        }
    };
    if(take.id=="01"){arc(2759,2779,true);arc(2934,2912,false);}
    else{arc(1820,1840,false);arc(2026,2007,true);}
}
// Once it clears the table, the glass carries the pads with it. These
// are grip points along the tapered wall (33.5 mm at the foot, 38.5
// at the rim). The middle finger reaches further than the ring finger.
// Keep the wrist free to roll above them as the elbow comes up.
inline void seatTumbler(Action& a,const string& id,int frame){
    float w=id=="01"?bump(2772,2779,2912,2920,frame):
            id=="13"?bump(1833,1840,2007,2015,frame):0;
    float carry=id=="01"?bump(2763,2779,2912,2930,frame):
                id=="13"?bump(1825,1840,2007,2022,frame):0;
    if(!carry||!a.prop[TUMBLER].visible)return;
    auto& actor=a.actor[FELIX];
    Frame tumbler=a.prop[TUMBLER].model;
    Grip fingers(actor,a.prop[TUMBLER].model,0,{});
    fingers.amount=w;
    // The fingers stay on the glass while the forearm carries its
    // weight. Bring the heel of the hand around the near side, rather
    // than folding the wrist behind the thumb as it leaves the table.
    auto& wrist=actor.bone[WRIST_L];
    auto& elbow=actor.bone[ELBOW_L];
    V from=(fingers.finger[1][0].xyz+fingers.finger[2][0].xyz)*.5f-wrist.o;
    V rest=unit(tumbler.dir({-51,-6,48}));
    V to=unit(mix(unit(from),rest,carry))*len(from);
    V delta=from-to;
    wrist.o+=delta;
    elbow.o+=.28f*delta;
    fingers.finger[4][0].xyz+=delta*.29f;
    fingers.finger[4][1].xyz+=delta*.12f;
    elbowArc(actor,0,1.06f);
    if(!w)return;
    fingers.bend(0,{52,78,1},{33,82,35},{12,86,44},{-5,90,43.4f});
    fingers.bend(1,{52,61,1},{30,62,36},{6,64,44.13f},{-12,65,41.13f});
    fingers.bend(2,{51,43,1},{32,42,33},{11,41,41.6f},{-5,40,41.4f});
    fingers.bend(3,{50,26,1},{35,22,27},{21,19,36},{8,15,39});
    fingers.bend(4,{64.5f,75,-55},{34,84,-45},{8,91,-48.5f},{-13,92,-46});
    if(w<1){
        // The pads must take an arc as they leave the rim, otherwise
        // the chord between the two poses can pass through the glass.
        float arc=4*w*(1-w);
        for(int k=0;k<5;k++)for(int j=0;j<4;j++){
            auto& pt=fingers.finger[k][j];
            V p=fingers.object.local(pt.xyz);
            V side=unit(V{p.x,0,p.z},X);
            float s=k==4?5.8f:4.1f;
            float change=s*arc*(.15f+.85f*ss(0,2,j));
            float radius=33.5f+5*p.y/115+pt.w;
            float lift=radius+1.93f-hypotf(p.x,p.z);
            float air=bump(0,.083f,.52f,.93f,w);
            pt.xyz+=fingers.object.dir(side)*mix(change,std::max(change,lift),air);
        }
    }
}
// The lens islands stand proud of the case. At grazing angles even a
// millimetre of daylight at a supporting fingertip reads as a loose grip.
// Measure the final skin against the rounded body and its two lenses.
inline float phoneDistance(V p){
    auto box=[&](V c,V h,float r){
        V d=simd_abs(p-c)-h+r;
        return len(simd_max(d,V{}))+fminf(0,simd_reduce_max(d))-r;
    };
    float d=box(V{0,4.5f,0},V{37,4.5f,77.5f},4.42f);
    d=fminf(d,box(V{0,.51f,0},V{34,.56f,74.5f},.53f));
    d=fminf(d,box(V{0,8.59f,0},V{34.5f,.465f,74.5f},.44f));
    if(p.z>20&&p.x>0&&p.y<0){
        d=fminf(d,box(V{17,-1,52},V{13.5f,1.5f,16.5f},1.4f));
        for(float z:{59.2f,44.5f})
            d=fminf(d,fmaxf(hypotf(p.x-20,p.z-z)-6.51f,fabsf(p.y+3.33f)-1.1f));
    }
    return d;
}
inline void seatPhone(Action& a,Mesh& surface){
    if(a.handset<=0)return;
    auto& p=a.actor[FELIX];
    auto phone=a.prop[PHONE].model;
    surface.reset();
    Hand hand(surface,p,Head(FELIX,p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,1);
    hand.sweep();
    for(int k=0;k<5;k++){
        size_t first=surface.v.size();
        hand.finger(k);
        V near={};
        float dist=999;
        for(size_t i=first+25*15;i<surface.v.size();i++){
            V v=phone.local(surface.v[i].p.xyz);
            float d=phoneDistance(v);
            if(d<dist){dist=d;near=v;}
        }
        if(dist>3.8f)continue;
        auto slope=[&](V axis){return phoneDistance(near+axis*.36f)-phoneDistance(near-axis*.36f);};
        V n=unit(V{slope(X),slope(Y),slope(Z)},-Y);
        float force=(k==4?a.tap:1)*ss(3.8f,2.2f,dist);
        V offset=phone.dir(n)*(a.handset*std::clamp(.014f-dist,-2.46f,1.18f)*(dist>0?force:1.f));
        auto& finger=p.finger[1][k];
        for(int j=0;j<4;j++)finger[j].xyz+=offset*(j==0?.18f:j==1?.68f:1);
    }
}
// A presenter can turn a palm over without moving its centre. Ease the
// fast roll separately from arm translation and grip. Follow the same
// quaternion hemisphere from frame to frame, before filtering, to avoid
// the singularity at the halfway point of a palm-up to palm-down beat.
inline void easePalms(Take& take){
    int n=int(take.frames.size());
    vector<Q> rot(n);
    vector<float> strength(n);
    for(auto role:{JUNE,FELIX})for(int h:{0,1}){
        std::fill(strength.begin(),strength.end(),0);
        auto pose=[&](int k)->Pose&{return take.frames[k].actor[role];};
        for(int i=0;i<n;i++){
            if(!pose(i).visible)continue;
            auto b=pose(i).bone[h?WRIST_R:WRIST_L];
            rot[i]=simd_quaternion(simd_matrix(b.x,b.y,b.z)).vector;
            if(i==0||!pose(i-1).visible)continue;
            float d=simd_dot(rot[i-1],rot[i]);
            if(d<0)rot[i]=-rot[i];
            float severity=ss(cosf(14.f*deg*.5f),cosf(27.f*deg*.5f),fabsf(d));
            if(!severity)continue;
            for(int k=std::max(i-12,0);k<std::min(i+12,n);k++)
                strength[k]=std::max(strength[k],severity*ss(12,3,fabsf(k-i+.5f)));
        }
        for(int i=0;i<n;i++)if(strength[i]>0&&pose(i).visible){
            Q sum={};float weight=0;
            for(int j=std::max(0,i-11);j<=std::min(n-1,i+11);j++)if(pose(j).visible){
                float w=bell((j-i)*.19f);
                weight+=w;sum+=w*rot[j];
            }
            Q value=mix(rot[i],sum/weight,strength[i]);
            if(simd_length_squared(value)<.05f)continue;
            auto q=simd_quaternion(simd_normalize(value));
            Gesture hand(pose(i),h);
            hand.move(Frame{hand.wrist.o,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)});
        }
    }
}
// Let the thumb lie across the outside of a bent knuckle. In a fist
// the pad rolls over the index. In a two-finger count it rolls over
// the folded ring finger. Solve along the palm normal, so a thumb
// passing directly over a joint never flips from one side to the other.
inline void opposition(Pose& p,int side){
    auto& digits=p.finger[side];
    const auto& palm=p.bone[side?WRIST_R:WRIST_L];
    auto& thumb=digits[4];
    V front=-palm.y;
    float size=digits[1][0].w/8.61f;
    float need=0;
    for(int i=0;i<4;i++){
        auto& d=digits[i];
        float curl=dot(d[0].xyz-d[3].xyz,palm.z)/size;
        float low=fmaxf(dot(d[3].xyz-d[0].xyz,front),dot(d[2].xyz-d[0].xyz,front));
        float closed=ss(-25,4,curl)*ss(11,30,low/size);
        if(!closed)continue;
        for(int j=2;j<4;j++)for(float f:{.5f,1.f}){
            Q q=mix(d[j-1],d[j],f);
            // The middle finger often lands under the last segment
            // of the thumb, between its joint and pad. Carry the
            // pressure from that contact along the whole segment.
            for(float t:{0.f,.333333f,.666667f,1.f}){
                Q padPoint=mix(thumb[2],thumb[3],t);
                V delta=padPoint.xyz-q.xyz;
                float height=dot(front,delta);
                float d2=dot(delta,delta)-height*height;
                float r=(padPoint.w+q.w)*1.075f;
                float spread=ss(1.26f,.94f,d2/(r*r));
                float pad=(root(r*r-d2)-height)/mix(.81f,1.f,t);
                need=std::max(need,closed*spread*ss(-1.28f*r,-.52f*r,height)*pad);
            }
        }
    }
    V shift=front*std::min(need,15.4f*size)*(1-p.anchor[side]);
    thumb[1].xyz+=.16f*shift;
    thumb[2].xyz+=.81f*shift;
    thumb[3].xyz+=shift;
}
// The hand has a hard target. The elbow still has a free angle around
// the shoulder-wrist line. Share fast changes of pole direction between
// neighbouring exposures without moving either endpoint or lengthening
// the arm. Work in world space, so a passing camera cut has no effect.
inline void easeElbows(Take& take){
    int n=int(take.frames.size());
    for(int role=0;role<4;role++)for(int hand=0;hand<2;hand++){
        int k=hand?ELBOW_R:ELBOW_L;
        auto pose=[&](int i)->Pose&{
            return take.frames[std::clamp(i,0,n-1)].actor[role];
        };
        vector<float> force(n);
        bool needed=false;
        for(int i=1;i<n-1;i++)if(pose(i-1).visible&&pose(i).visible&&pose(i+1).visible){
            V lead=pose(i+1).bone[k].o-pose(i).bone[k].o;
            V trail=pose(i).bone[k].o-pose(i-1).bone[k].o;
            float weight=std::max(ss(5.8f,21.4f,len(lead-trail)),ss(27,54,len(lead)));
            if(!weight)continue;
            needed=true;
            for(int j=std::max(0,i-10);j<=std::min(n-1,i+10);j++)
                force[j]=std::max(force[j],weight*ss(11,3,abs(i-j)));
        }
        if(!needed)continue;
        vector<V> next(n);
        for(int step=0;step<3;step++){
            for(int i=0;i<n;i++)if(force[i]&&pose(i).visible){
                auto& b=pose(i).bone;
                V line=unit(b[k+1].o-b[k-1].o);
                V center=b[k-1].o+line*dot(b[k].o-b[k-1].o,line);
                V radial=b[k].o-center;
                V w{};
                for(int j=-6;j<=6;j++)if(pose(i+j).visible){
                    V q=pose(i+j).bone[k].o-center;
                    w+=(q-line*dot(line,q))*bell(j*.324f);
                }
                V pole=unit(w,unit(radial));
                V v=unit(mix(unit(radial),pole,.886f*force[i]),unit(radial));
                next[i]=center+v*len(radial);
            }
            for(int i=0;i<n;i++)if(force[i]&&pose(i).visible)pose(i).bone[k].o=next[i];
        }
        // The pole has no leverage when the arm straightens. Ease the
        // last part of that reach in space, with soft length constraints.
        // A hard square-root solution would snap near full extension.
        vector<V> reference(n);
        for(int i=0;i<n;i++)reference[i]=pose(i).bone[k].o;
        float length=187.f*(role==ADA?.68f:role==OKAFOR?1.02f:role==JUNE?1:1.06f);
        // Follow a hard reach with the collarbone. Relax the small
        // shoulder offset introduced by the reach limit over the same
        // exposures, keeping wrist and fingers fixed to their targets.
        vector<V> anchor(n);
        for(int i=0;i<n;i++)anchor[i]=pose(i).bone[k-1].o;
        for(int i=1;i<n-1;i++)if(pose(i-1).visible&&pose(i).visible&&pose(i+1).visible){
            float w=ss(4.2f,13.f,len(anchor[i-1]+anchor[i+1]-2*anchor[i]));
            if(w>0)for(int j=std::max(0,i-6);j<=std::min(n-1,i+6);j++)
                force[j]=std::max(force[j],w*ss(7,2,abs(i-j)));
        }
        for(int i=0;i<n;i++)if(force[i]&&pose(i).visible){
            V offset{};
            float total=0;
            for(int j=std::max(0,i-4);j<=std::min(n-1,i+4);j++)if(pose(j).visible){
                float amount=bell(.512f*(i-j));
                offset+=(anchor[j]-anchor[i])*amount;
                total+=amount;
            }
            V v=offset/total;
            pose(i).bone[k-1].o+=force[i]*v*(8.f/sqrtf(64+dot(v,v)));
        }
        for(int step=0;step<9;step++){
            for(int i=0;i<n;i++)if(force[i]&&pose(i).visible){
                auto& b=pose(i).bone;
                V shoulder=b[k-1].o,wrist=b[k+1].o;
                V near=pose(i-1).visible?pose(i-1).bone[k].o:b[k].o;
                V far=pose(i+1).visible?pose(i+1).bone[k].o:b[k].o;
                V target=mix(reference[i],(near+far)*.5f,.932f);
                V goal=mix(b[k].o,target,.745f);
                for(int j=0;j<2;j++){
                    V a=goal-shoulder,c=goal-wrist;
                    goal+=.335f*(unit(a)*(length-len(a))+unit(c)*(length-len(c)));
                }
                next[i]=mix(reference[i],goal,force[i]);
            }
            for(int i=0;i<n;i++)if(force[i]&&pose(i).visible)pose(i).bone[k].o=next[i];
        }
    }
}
inline void settleHands(Action& a){
    for(int j=0;j<4;j++){
        auto& p=a.actor[j];if(!p.visible)continue;
        float scale=j==ADA?.68f:j==OKAFOR?1.02f:j==JUNE?1:1.06f;
        for(int i=0;i<2;i++){
            elbowArc(p,i,scale);
            if(j==JUNE&&a.prop[BOX].visible)clearCrate(p,i,a.prop[BOX].model);
            if(j==FELIX&&a.turnPage>0)
                supportGrip(p,i,bump(34.83f,35.17f,36.44f,36.94f,a.turnPage));
            wristArc(p,i);
            opposition(p,i);
            // Keep the heel behind the knuckles through the roll from
            // palm-up to palm-down. The fingertips stay on their targets.
            Gesture hand(p,i);
            V middle=(hand.finger[1][0].xyz+hand.finger[2][0].xyz)*.5f;
            V axis=middle-hand.wrist.o;
            float reach=len(axis)/scale;
            V shift=unit(axis,hand.wrist.z)*((reach-std::clamp(reach,54.f,79.f))*scale);
            hand.wrist.o+=shift;
            hand.elbow.o+=.38f*shift;
            elbowArc(p,i,scale);
        }
    }
    for(int it=0;it<7;it++){
        for(auto& p:a.actor)if(p.visible)for(int i=0;i<2;i++)projectHand(p,i);
        pinchContacts(a);
        crateRim(a);
        contact(a);
    }
}
} // namespace jf
