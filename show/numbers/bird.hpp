#pragma once
// The bird people of No. 06. They act on the same engine as the cast (cues, breath, gaze, lips, weight, walk): a Part with
// Ada's proportions moves underneath, and this file grows a bird on it: a plump body of overlapping feathers, wings that
// hang from the arms and fan with the hands, a beak that sings, lids, brow tufts, a crest that lifts with surprise.
// Units are millimetres; a bird stands about 1.1 m to the crown.
#include "company.hpp"
#include <mutex>

namespace jf::numbers {
struct Plumage {
    unsigned breast,belly,back,wing,tip,mask,crown,beak,iris,leg;
    float crest=1;      // how long the crest is
    int scarf=0;        // 0 none, 1 a knitted scarf, 2 a wreath of moon daisies, 3 a shawl and spectacles
    unsigned wool=0xc8553a;
    float stout=1;      // how round
};
const Plumage HIM{.breast=0xe88a4a,.belly=0xf3d9a8,.back=0x3a4a72,.wing=0x2f3f6b,.tip=0x5fa7a8,.mask=0xfbeccb,.crown=0x2c3560,.beak=0xe9a63c,.iris=0xd98a2b,.leg=0xc98a4a,.crest=1.f,.scarf=1,.wool=0xb8412f};
const Plumage HER{.breast=0xd9c3dc,.belly=0xf6ecdf,.back=0x3f7f86,.wing=0x2f6b78,.tip=0xe6b8c8,.mask=0xfff4ea,.crown=0x2f6470,.beak=0xd98f86,.iris=0x4fb0a0,.leg=0xb5827e,.crest=1.25f,.scarf=2};
const Plumage ELDER{.breast=0xb9b3a8,.belly=0xe9e4d8,.back=0x6b6f7c,.wing=0x565b6b,.tip=0xcfc8b8,.mask=0xf4efe2,.crown=0x7c8090,.beak=0xc9b27a,.iris=0x8a9fb8,.leg=0xa89878,.crest=.7f,.scarf=3,.wool=0x5a4a78,.stout=1.08f};

struct Bird {
    Mesh& g;const Pose& p;const Plumage& c;float t,seed;
    Frame head;                 // the middle of the skull
    float raise,puff;
    static constexpr float HX=141,HY=127,HZ=134;
    static constexpr float EYE_R=45;
    Bird(Mesh& mesh,const Pose& pose,const Plumage& look,float time,float s):g(mesh),p(pose),c(look),t(time),seed(s){
        head=p.bone[HEAD];head.o=head.at({0,104,18});
        const auto& e=p.e;
        raise=sat(.10f+.85f*e.wide+.45f*sat(e.outer)+.25f*sat(e.inner)-.35f*e.knit-.25f*e.frown);
        puff=.5f*e.cheek+.3f*e.smile;
    }
    // ---------------------------------------------------------------- one feather
    // root to tip along d, flat side n; w: half width; droop: how far the tip falls towards -n
    void vane(V root,V d,V n,float l,float w,V base,V tip,float droop=.06f,float sheen=.3f,int nu=6,int nv=5,float point=.55f,bool down=false){
        d=unit(d);V side=unit(cross(n,d),X);n=cross(d,side);
        g.patch(nu,nv,[&](float u,float v){
            float q=u*2-1,s=.03f+.97f*v;
            float half=w*powf(sinf(pi*powf(.06f+.93f*s,point+.2f)),.62f)*(s>.985f?.55f:1.f);
            V at=root+d*(l*s)+side*(q*half)-n*(l*droop*s*s+half*.34f*q*q);
            V dye=mix(base,tip,ss(.30f,.98f,s+.10f*q*q));
            Vertex x(at,Paint(dye,VELVET,.72f),Q{q,l*s,(down?8.f:7.f)+.9f*s,sheen});
            x.n.xyz=unit(n+side*(q*.42f)+d*(droop*s));
            return x;
        });
    }
    // ---------------------------------------------------------------- the body
    struct Ring {V o,x,y,z;float rx,front,back;};
    std::array<Ring,8> rings()const{
        auto at=[&](int j,V o,float rx,float f,float b){const Frame& k=p.bone[j];return Ring{k.at(o),k.x,k.y,k.z,rx*c.stout,f*c.stout,b*c.stout};};
        float br=1+.012f*sinf(t*1.55f+seed*2.1f);
        return {at(HIPS,V{0,-146,-26},34,40,34),at(HIPS,V{0,-112,-8},122,122,108),at(HIPS,V{0,-34,12},176*br,184*br,150),at(SPINE,V{0,8,18},181*br,190*br,150),
                at(CHEST,V{0,2,14},168*br,172*br,138),at(CHEST,V{0,86,8},142,140,120),at(NECK,V{0,26,8},124,120,112),at(NECK,V{0,78,14},118,116,112)};
    }
    std::array<Ring,8> R;
    Ring ring(float v)const{
        float f=sat(v)*7;int i=std::min(int(f),6);float u=f-i;
        auto pick=[&](int k)->const Ring&{return R[std::clamp(k,0,7)];};
        const Ring &a=pick(i-1),&b=pick(i),&d=pick(i+1),&e=pick(i+2);
        Ring r;r.o=cat(a.o,b.o,d.o,e.o,u);r.x=unit(mix(b.x,d.x,u));r.z=unit(mix(b.z,d.z,u));r.y=cross(r.z,r.x);
        r.rx=cat(a.rx,b.rx,d.rx,e.rx,u);r.front=cat(a.front,b.front,d.front,e.front,u);r.back=cat(a.back,b.back,d.back,e.back,u);return r;
    }
    V skin(float v,float a)const{Ring r=ring(v);float s=sinf(a),k=cosf(a);return r.o+r.x*(r.rx*s)+r.z*((k>0?r.front:r.back)*k);}
    V out(float v,float a)const{V du=skin(v,a+.03f)-skin(v,a-.03f),dv=skin(std::min(1.f,v+.02f),a)-skin(std::max(0.f,v-.02f),a);return unit(cross(du,dv));}
    V dye(float v,float a,float n)const{ // a: 0 at the front; n: a little noise, so the edges of the markings are ragged
        float f=.5f+.5f*cosf(a)+.10f*n;
        V low=mix(rgb(c.belly),rgb(c.breast),ss(.26f,.56f,v+.06f*n));
        V coat=mix(rgb(c.back),rgb(c.wing),ss(.55f,.15f,v));
        V r=mix(coat,low,ss(.40f,.62f,f));
        return r*(1+.10f*n);
    }
    void body(){
        R=rings();
        g.patch(48,36,[&](float u,float v){float a=u*tau;V q=skin(v,a)-out(v,a)*9.f;Vertex x(q,Paint(dye(v,a,0)*.80f,VELVET,.9f),Q{q.x,q.y,3,0});x.n.xyz=out(v,a);return x;},true);
        // Rows of feathers from the rump up, each row lapping the one below it.
        Dice d{uint32_t(977+seed*31)};d();
        constexpr int ROWS=25;
        for(int j=0;j<ROWS;j++){
            const float v=.05f+.93f*j/ROWS;const int n=j<2?26:j<4?44:58;
            for(int i=0;i<n;i++){
                float jig=d.sym(),k=d.sym(),lay=d.sym(),a=(i+(j&1)*.5f+.30f*jig)/n*tau,vv=v+.012f*k;
                V at=skin(vv,a),up=skin(std::min(1.f,vv+.03f),a),down=unit(at-up),o=out(vv,a);
                const float back=.5f-.5f*cosf(a);
                float neck=ss(.76f,.90f,v),size=mix(31.f,38.f,back)*mix(1.f,.66f,neck)*(1+.16f*k);
                V col=dye(vv,a,k);down=unit(down+cross(o,down)*(.16f*lay));
                vane(at-o*5.f,down+o*(.13f+.17f*neck+.06f*jig+.08f*puff),o,size*1.62f,size*.50f,col*.88f,col*(1.06f+.05f*lay),.07f,.08f+.45f*back,4,4,.72f,back<.62f);
            }
        }
    }
    // ---------------------------------------------------------------- the wings
    void wing(int i){
        const float s=i?-1:1;
        const Frame &shoulder=p.bone[i?UPPER_R:UPPER_L],&elbow=p.bone[i?ELBOW_R:ELBOW_L],&wrist=p.bone[i?WRIST_R:WRIST_L];
        auto digit=[&](int k,int j){return V(p.finger[i][k][j].xyz);};
        V hand=unit(wrist.z),trail=unit(wrist.x*s),face=unit(wrist.y);
        V fore=unit(wrist.o-elbow.o),upper=unit(elbow.o-shoulder.o);
        float reach=0;{float l=0;for(int j=0;j<3;j++)l+=len(digit(1,j+1)-digit(1,j));reach=len(digit(1,3)-digit(1,0))/std::max(l,1.f);}
        float lifted=ss(-.75f,.0f,fore.y),spread=sat(.16f+.84f*ss(.80f,.985f,reach)*mix(.45f,1.f,lifted));
        V coat=rgb(c.wing),tip=rgb(c.tip),back=rgb(c.back);
        // the arm itself, under the coverts: dark above, pale below
        const size_t first=g.v.size();
        g.curve({four(shoulder.o-upper*20,46),four(mix(shoulder.o,elbow.o,.5f),42),four(elbow.o,34),four(mix(elbow.o,wrist.o,.5f),29),four(wrist.o,23),four(wrist.o+hand*38,16),four(wrist.o+hand*62,4)},Paint(back*.8f,VELVET,.9f),22,14,X,.80f);
        // which way the feathers of the forearm and the upper arm trail
        V ft=unit(trail-fore*dot(trail,fore),wrist.x),fn=unit(cross(ft,fore)*s);if(dot(fn,face)<0)fn=-fn;
        V ut=unit(mix(ft,-Y*.7f+p.bone[CHEST].z*-.5f,.5f));ut=unit(ut-upper*dot(ut,upper),ft);V un=unit(cross(ut,upper)*s);if(dot(un,face)<0&&dot(un,p.bone[CHEST].x*s)<0)un=-un;
        for(size_t k=first;k<g.v.size();k++)g.v[k].c.xyz=mix(back*.8f,mix(rgb(c.belly),rgb(c.breast),.25f)*.86f,ss(.15f,-.25f,dot(V(g.v[k].n.xyz),fn)));
        auto flutter=[&](int k){return .035f*sinf(t*2.3f+k*.9f+seed*3+i);};
        // primaries: a fan at the hand, its first five feathers the bird's fingers
        for(int k=0;k<8;k++){
            float f=k/7.f,fan=mix(.05f,1.18f,f)*mix(.30f,1.f,spread)-.10f*spread;
            V d=hand*cosf(fan)+trail*sinf(fan);
            float curl=k<4?.5f*(1-reach):.1f;
            V root=wrist.o+hand*mix(40.f,-6.f,f)+trail*mix(-4.f,10.f,f)+face*(6-1.6f*k);
            float l=mix(168.f,150.f,f)*(1-.14f*bell((f-.02f)/.10f));
            vane(root,d+face*(flutter(k)*spread-.04f),face,l,17+3*f,coat*(.78f+.05f*(k&1)),mix(coat,tip,.75f),.05f+.35f*curl,.75f,6,8,.60f);
        }
        // secondaries along the forearm
        for(int k=0;k<8;k++){
            float f=k/7.f;V root=mix(wrist.o,elbow.o,f)+fn*(4-k*1.2f);
            float open=mix(mix(.30f,1.02f,spread),mix(.42f,1.30f,spread),f);
            V d=fore*cosf(open)+ft*sinf(open);
            vane(root,d+fn*(flutter(k+8)*spread*.7f),fn,mix(150.f,138.f,f),21,coat*(.74f+.05f*(k&1)),mix(coat,tip,.45f),.07f,.75f,6,7,.62f);
        }
        // tertials close the gap to the body
        for(int k=0;k<4;k++){
            float f=(k+.6f)/4.4f;V root=mix(elbow.o,shoulder.o,f*.8f)+un*2;
            float open=mix(.35f,1.25f,spread);
            vane(root,upper*cosf(open)+ut*sinf(open),un,mix(128.f,96.f,f),24,back*.74f,mix(back,tip,.22f),.09f,.6f,6,6,.66f);
        }
        // coverts: three rows over the roots, on the back of the wing and, paler, under it
        for(int side:{1,-1})for(int row=0;row<4;row++){
            int n=13-row;for(int k=0;k<n;k++){
                float f=(k+.5f*(row&1))/(n-1.f);
                bool arm=f>.62f;float h=arm?(f-.62f)/.38f:f/.62f;
                V root=arm?mix(elbow.o,shoulder.o,h):mix(wrist.o+hand*34,elbow.o,h);
                V nn=arm?un:fn,tt=arm?ut:ft,ax=arm?upper:fore;
                float r=mix(20.f,45.f,f)*.82f+6;
                root+=nn*(side*(r+2.2f*row))-tt*(row*15.f-6.f);
                float open=mix(.40f,1.12f,spread);
                V col=side>0?mix(back,coat,.4f+.3f*(row==0)):mix(rgb(c.belly),rgb(c.breast),.25f);
                vane(root,ax*cosf(open)+tt*sinf(open)+nn*(side*.04f),nn*float(side),mix(66.f,54.f,row/3.f),20,col*(.80f+.06f*((k+row)&1)),col*1.12f,.08f,side>0?.6f:.1f,4,4,.66f);
            }
        }
    }
    // ---------------------------------------------------------------- tail and legs
    void tail(){
        const Frame& h=p.bone[HIPS];V root=h.at({0,-96,-104});
        float lift=.12f*raise+.03f*sinf(t*1.9f+seed);
        for(int k=0;k<7;k++){
            float f=k/3.f-1,fan=f*(.20f+.16f*raise);
            V d=h.dir({sinf(fan),-.62f+lift*2,-.80f*cosf(fan)});
            vane(root+h.x*(f*24)-h.z*(3*fabsf(f)),d,h.dir({f*.12f,.80f,-.60f}),205-26*f*f,24,rgb(c.wing)*.72f,mix(rgb(c.wing),rgb(c.tip),.6f),.05f,.7f,6,8,.62f);
        }
    }
    void leg(int i){
        const Frame &hip=p.bone[i?THIGH_R:THIGH_L],&knee=p.bone[i?KNEE_R:KNEE_L],&foot=p.bone[i?FOOT_R:FOOT_L];
        const float s=i?-1:1;Paint horn(c.leg,SKIN,.42f);
        horn.kind=MATTE;
        V ankle=foot.o+foot.y*-6;
        // the drumstick
        Dice d{uint32_t(311+i*17+seed*7)};d();
        V low=mix(knee.o,ankle,.20f),fluff=mix(rgb(c.belly),rgb(c.breast),.35f);
        g.curve({four(hip.o+Y*14,78),four(mix(hip.o,knee.o,.5f),74),four(knee.o,50),four(low,15)},Paint(fluff*.80f,VELVET,.9f),14,16,Z);
        V axis=unit(low-hip.o),sx=unit(cross(axis,Z)),sz=cross(sx,axis);
        for(int j=0;j<9;j++)for(int k=0;k<20;k++){
            float f=(j+.6f)/9,a=(k+.5f*(j&1)+.3f*d.sym())/20*tau;
            V o=sx*sinf(a)+sz*cosf(a);float r=f<.62f?mix(78.f,62.f,f/.62f):mix(62.f,14.f,(f-.62f)/.38f);
            V at=(f<.72f?mix(hip.o,knee.o,f/.72f):mix(knee.o,low,(f-.72f)/.28f))+o*r;
            vane(at-o*3.f,axis+o*(.13f-.30f*ss(.6f,1,f)),o,mix(48.f,32.f,f),mix(17.f,9.f,f),fluff*.90f,fluff*1.08f,.08f,.05f,4,4,.70f,true);
        }
        // the shank, with its row of scales, and the toes
        g.curve({four(low-unit(ankle-low)*10,13),four(mix(low,ankle,.45f),10.5f),four(ankle,12.5f)},horn,10,12,Z,.92f);
        for(int k=0;k<9;k++){V o=mix(low,ankle,(k+1.2f)/10)+foot.z*8.f;g.oval(o,{8,7,5},Paint(rgb(c.leg)*(1.02f+.08f*(k&1)),MATTE,.38f),10,6);}
        V heel=foot.at({0,-44*.72f,-6});
        const float yaw[4]={-.46f,.0f,.46f,pi},size[4]={84,102,80,54};
        for(int k=0;k<4;k++){
            float a=yaw[k]*1.f-s*.06f;V dir=foot.dir({sinf(a),0,cosf(a)});float l=size[k];
            V a0=ankle,a1=heel+dir*(l*.30f)+foot.y*13,a2=heel+dir*(l*.66f)+foot.y*8,a3=heel+dir*(l*.92f)+foot.y*4,a4=heel+dir*(l*1.10f)-foot.y*3;
            g.curve({four(a0,11),four(a1,9.5f),four(a2,8.6f),four(a3,7.2f)},horn,12,10,Y,.86f);
            g.curve({four(a3-dir*4,6.5f),four(mix(a3,a4,.55f)+foot.y*3,4.6f),four(a4,.7f)},Paint(rgb(c.leg)*.36f,MATTE,.25f),8,9,Y,.8f);
        }
    }
    // ---------------------------------------------------------------- the head
    V dome(V n)const{return V{n.x*HX,n.y*HY+(n.y>0?0:-6*n.y*n.y),n.z*HZ+10*ss(.5f,1,n.z)};}
    V crownDye(V n,float k)const{
        float mask=ss(.02f,.40f,n.z-.55f*sat(n.y-.18f)+.08f*k-.18f*sat(fabsf(n.x)-.62f));
        float cheek=ss(.46f,.22f,hypotf(fabsf(n.x)-.60f,n.y+.34f))*.7f;
        V r=mix(mix(rgb(c.back),rgb(c.crown),ss(-.2f,.45f,n.y)),rgb(c.mask),mask);
        r=mix(r,rgb(c.breast),cheek*mask);
        return r*(1+.09f*k);
    }
    V eyeAt(float s)const{return {s*62,8,90};}
    void skull(){
        Scope local(g,head);
        g.patch(44,30,[&](float u,float v){float a=u*tau,b=(v-.5f)*pi;V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};V q=dome(n)-n*7.f;Vertex x(q,Paint(crownDye(n,0)*.86f,VELVET,.9f),Q{q.x,q.y,3,0});x.n.xyz=n;return x;},true);
        Dice d{uint32_t(5113+seed*13)};d();
        const int N=1250;
        for(int i=0;i<N;i++){
            // evenly over the dome, laid from the back forwards so the nearer rows lap the farther
            float z=-1+2*(i+.5f)/N,a=i*2.39996323f,r=sqrtf(1-z*z);
            V n{r*cosf(a),r*sinf(a),z};float k=d.sym(),k2=d.sym(),k3=d.sym();
            if(n.y<-.90f)continue;
            V q=dome(n);
            float open=1;                                                       // clear of the eyes and the beak
            for(float s:{-1.f,1.f}){V e=eyeAt(s);if(q.z>20)open=std::min(open,ss(EYE_R*.86f,EYE_R*1.10f,hypotf(q.x-e.x*1.10f,q.y-e.y)));}
            if(q.z>0)open=std::min(open,ss(22.f,34.f,hypotf(q.x/1.25f,q.y+30)));
            V away=unit(V{0,-.10f,1}),flow=unit(n*dot(n,away)-away);           // away from the beak
            flow=unit(flow+V{0,-.42f,0}-n*dot(n,V{0,-.42f,0}));flow=unit(flow+cross(n,flow)*(.20f*k3));
            float size=mix(30.f,17.f,ss(-.2f,.8f,n.z))*(1+.16f*k)*mix(.02f,1.f,open); // the count of feathers never changes
            V col=crownDye(n,k*.7f);const float top=ss(.1f,.7f,n.y)*ss(.6f,.1f,n.z);
            vane(q-n*4.f,flow+n*(.11f+.06f*k2+.12f*puff*ss(.0f,.6f,n.z)*ss(.1f,-.3f,n.y)),n,size*1.6f,size*.46f,col*.90f,col*(1.05f+.06f*k3),.07f,.06f+.5f*top,4,4,.72f,top<.4f);
        }
        for(float s:{-1.f,1.f}){eye(s,eyeAt(s),EYE_R,unit(V{s*.40f,.0f,1}),mix(rgb(c.mask),rgb(c.crown),.12f)*.90f);brow(s);}
        beak();crest();
    }
    // s: which side (0: one eye in the middle); lid: the colour of its lids. Also used by the plush captains (plush.hpp).
    void eye(float s,V where,float r,V out_,V lid){
        const auto& e=p.e;
        Frame socket=Frame::look(where,out_);
        Scope local(g,socket);g.eyes.push_back({g.f.o,g.f.z});
        g.oval({0,0,0},{r,r,r},Paint(0xefe6d8,MATTE,.16f),36,24);
        // the iris rides round the ball under a clear dome
        float gx=std::clamp(p.e.gazeX*1.35f-s*.29f,-.55f,.55f),gy=std::clamp(p.e.gazeY*1.4f,-.40f,.40f);
        Frame ball=Frame{}.turn(Y,gx).turn(X,-gy);
        auto cap=[&](float from,float to,float lift,int rows,auto paint){
            g.patch(96,rows,[&](float u,float v){float a=u*tau,q=mix(to,from,v);V n=ball.dir({sinf(q)*cosf(a),sinf(q)*sinf(a),cosf(q)});Vertex x(n*(r+lift),paint(a,1-v),Q{});x.n.xyz=n;return x;},true);
        };
        V iris=rgb(c.iris);const float I=.98f,P=.52f+.06f*e.wide-.04f*e.squint;
        cap(P,I,.35f,14,[&](float a,float v){ // v: 0 at the pupil, 1 at the rim
            float ray=.5f+.5f*sinf(a*31+3*sinf(a*7)+v*2),low=.5f+.5f*sinf(-a);
            V q=iris*(.34f+.95f*low*low)*(1+.34f*(ray-.5f)*bell((v-.45f)/.35f))*(1-.86f*ss(.70f,1.f,v))*(.70f+.5f*bell((v-.22f)/.22f));
            return Paint(q,MATTE,.16f);});
        cap(.0f,P+.02f,.5f,4,[&](float,float){return Paint(0x040508,MATTE,.10f);});
        // the moon and a lantern in it: they stay where the light is while the eye turns
        for(auto [n,size,k]:{std::tuple{unit(V{-.30f-s*.05f,.40f,1}),7.6f,1.6f},std::tuple{unit(V{.26f-s*.05f,-.36f,1}),3.6f,.7f}}){
            Frame f=Frame::look(n*(r+1.2f),n);Scope on(g,f);float open=1-ss(.40f,.75f,e.blink);
            g.oval({0,0,0},{size*open+.01f,size*open+.01f,.6f},Paint(V{1,.97f,.90f}*k,LAMP,.3f),20,6);
        }
        // The lids: two shells that hug the ball and meet at its corners.
        const float shut=sat(e.blink),A=1.02f,tilt=.10f+.16f*(e.inner-.4f*e.outer)-.20f*e.knit;
        const float high=mix(.86f+.18f*e.wide-.34f*e.squint-.44f*e.droop-.08f*e.smile,-.16f,shut),deep=mix(.80f+.10f*e.wide-.34f*e.squint-.38f*e.cheek,.17f,shut);
        auto edge=[&](float a,bool top){
            float q=std::clamp(a/A,-1.f,1.f),round=powf(std::max(0.f,1-q*q),.46f);
            float mid=-.04f-tilt*q*s*.55f*(1-.6f*shut);                         // the outer corner sits a little lower
            return mid+(top?high:-deep)*round;
        };
        auto on_=[&](float a,float b,float lift){return V{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)}*(r+lift);};
        for(bool top:{true,false}){
            g.patch(44,9,[&](float u,float v){float a=(u-.5f)*pi*1.10f,b=mix(edge(a,top),top?1.5f:-1.5f,v);V q=on_(a,b,2.2f+1.2f*v);
                Vertex x(q,Paint(lid*mix(.74f,1.f,ss(0,.25f,v)),VELVET,.8f),Q{q.x,q.y,3,0});x.n.xyz=unit(q);return x;},false,top?1:-1);
            g.tube(44,8,[&](float u){float a=(2*u-1)*A*1.01f;return four(on_(a,edge(a,top),2.6f),(top?3.0f:1.7f)*(.55f+.45f*sinf(pi*u)));},Paint(top?0x1a121c:0x4a3440,MATTE,.42f),Z);
        }
    }
    void brow(float s){
        const auto& e=p.e;V col=mix(rgb(c.crown),rgb(c.mask),.22f);
        for(int k=0;k<8;k++){
            float q=k/3.5f-1; // -1 at the beak, 1 at the temple
            float y=60+9*(1-q*q)+e.arch*6*(1-q*q)*(s>0?1.f:.3f)+11*e.wide+(q<0?-q*13*(e.inner+.62f-1.15f*e.knit):q*(9*e.outer-7))-5*e.squint-4*e.knit;
            V at{s*(62+q*34),8+y,0};at.z=HZ*sqrtf(std::max(.05f,1-sq(at.x/HX)-sq(at.y/HY)))+6;
            V n=unit(V{at.x/(HX*HX),at.y/(HY*HY),at.z/(HZ*HZ)});
            V along=unit(V{s,.30f-.60f*q-.30f*(e.inner+.2f)+.3f*e.outer+.35f*e.knit,-.25f*(1+q)});
            vane(at,along+n*.12f,n,28-6*q*q,5.8f-2*q*q,col,mix(col,rgb(c.tip),.25f),.06f,.2f,5,5,.60f,true);
        }
    }
    void beak(){
        const auto& e=p.e;
        float open=sat(.80f*e.jaw+.20f*e.funnel+.10f*e.wide-.55f*e.close-.4f*e.press),kiss=.12f*e.pucker+.06f*e.funnel;
        V horn=rgb(c.beak);const V hinge{0,-29,110};
        auto cone=[&](Frame f,float l,float w,float h,float hook,bool upper){
            Scope local(g,f);
            g.patch(28,14,[&](float u,float v){
                float a=u*tau,k=powf(1-v*.985f,.72f);
                float x=sinf(a),y=cosf(a);
                float ridge=upper?(y>0?1+.16f*powf(y,6.f):.16f):(y<0?1:.10f);
                V q{x*w*k,y*h*k*ridge-(upper?1.f:-.35f)*hook*v*v,-10+(l+10)*v};
                V col=horn*mix(1.02f,.70f,ss(.55f,1,v))*(upper?1:.88f);
                return Vertex(q,Paint(col,MATTE,.26f),Q{});
            },true);
        };
        Frame up;up.o={0,-17,112};up=up.turn(X,-.06f-.10f*open-.05f*e.wide);
        cone(up,82*(1-kiss),36*(1+.10f*e.smile),25,19,true);
        Frame low;low.o=hinge;low=low.turn(X,.10f+.62f*open);
        cone(low,66*(1-kiss),31*(1+.12f*e.smile),15,-4,false);
        {Scope in(g,Frame{{0,-27,106}});g.oval({0,-7*open,8},{27,3+15*open,19},Paint(0x4a1420,MATTE,.6f),20,12);}
        {Scope in(g,low);g.curve({four(V{0,2,0},9),four(V{0,3.5f,18},8),four(V{0,4.5f+5*e.tongue,34},4.5f)},Paint(0xc8606a,MATTE,.35f),10,10,Y,.45f);}
        // the corners of the mouth carry the smile
        for(float s:{-1.f,1.f}){
            float lift=17*e.smile+6*e.cheek-15*e.frown+s*7*e.wry,back=7*e.smile;
            V a{s*26,-26,127},b{s*(44+3*e.smile),-28+.30f*lift-3*open,117-back*.3f},d{s*(57+4*e.smile),-28+lift-7*open,103-back};
            g.curve({four(a,4.4f),four(b,5.2f),four(d,3.0f),four(d+V{s*3,2,-5},.8f)},Paint(horn*.86f,MATTE,.34f),12,9,Y,.8f);
        }
    }
    void crest(){
        // Long narrow plumes that lie back, and stand up with surprise. The tips are the only light a bird gives off.
        V stem=rgb(c.crown);
        for(int k=0;k<9;k++){
            float f=k/8.f,s=k?(k&1?1.f:-1.f):0.f,wide_=(k+1)/2/4.f;
            V n=unit(V{s*(.06f+.24f*wide_),.96f-.10f*wide_,.30f-.75f*f});
            float a=mix(.12f,1.02f,raise)*(1-.15f*f)+.035f*sinf(t*1.7f+k+seed);
            V back=unit(V{s*.20f,.10f,-1});back=unit(back-n*dot(back,n));
            V d=back*cosf(a)+n*sinf(a);
            float l=c.crest*mix(150.f,104.f,wide_)*(1+.05f*sinf(k*2.4f));
            vane(dome(n)-n*5.f,d,unit(n*cosf(a)-back*sinf(a)),l,9.5f,stem*.9f,rgb(c.tip)*1.35f,.30f,.8f,6,12,.24f);
        }
    }
    void wear(){
        if(c.scarf==1){ // a knitted scarf, one end over the shoulder
            Ring r=ring(.845f);Paint wool(c.wool,KNIT,.9f);
            // Two wraps that cross on their way round and sag at the front, so it reads as one long soft thing and not as hoops.
            for(int turn=0;turn<2;turn++)g.tube(72,16,[&](float u){float a=u*tau+.4f,slant=turn?1.f:-1.f;V q=r.o+r.x*(sinf(a)*(r.rx+15))+r.z*(cosf(a)*((cosf(a)>0?r.front:r.back)+15));
                q+=r.y*(-13+turn*21+slant*6*sinf(a+.9f)+4*sinf(a*2+turn*2.1f)-7*cosf(a));return four(q,25+2.2f*sinf(a*3+turn*2)+1.4f*sinf(a*7+turn));},wool,r.y,.74f);
            const float SIDE=.40f;const V n0=out(.80f,SIDE);V knot=skin(.80f,SIDE)+n0*26;
            g.tube(16,14,[&](float u){float a=(u-.5f)*2.6f;return four(knot+n0*(10*cosf(a)-5)+r.y*(30*sinf(a)),20-5*sq(2*u-1));},wool,n0,.80f);
            // The two ends lie flat on his front, whichever way up he is, with a fringe.
            float sway=.10f*sinf(t*1.3f+seed);
            for(int k:{0,1}){
                auto lie=[&](float u){float v=.785f-u*(k?.36f:.27f),a=SIDE-.05f+.17f*k+sway*u*u;return skin(v,a)+out(v,a)*(10+9*k+5*u*(1-u));};
                g.tube(26,14,[&](float u){return four(lie(u),20+9*ss(0.f,.45f,u));},wool,out(.74f,SIDE),.26f);
                const V end=lie(1),down=unit(end-lie(.9f)),n=out(.785f-(k?.36f:.27f),SIDE+.12f*k),across=unit(cross(down,n));
                for(int j=0;j<8;j++){const float x=(j/7.f-.5f)*2;const V o=end+across*(x*25)-down*4.f;g.curve({four(o,3.4f),four(o+down*17+n*2.f+across*(1.5f*sinf(j*2.3f)),3.f),four(o+down*(31+4*sinf(j*3.1f))+across*(3*sinf(j*1.7f+t)),2.f)},Paint(rgb(c.wool)*1.12f,KNIT,.9f),6,6);}
            }
        }else if(c.scarf==2){ // a wreath of moon daisies
            Ring r=ring(.84f);
            auto at=[&](float a,float lift){return r.o+r.x*(sinf(a)*(r.rx+lift))+r.z*(cosf(a)*((cosf(a)>0?r.front:r.back)+lift))+r.y*(12*cosf(a)-14);};
            g.tube(60,8,[&](float u){float a=u*tau;V q=at(a,12+2*sinf(a*9));return four(q+r.y*(4*cosf(a*9)),5.2f);},Paint(0x4f7a4a,MATTE,.7f),Y);
            for(int k=0;k<13;k++){
                float a=(k+.5f)/13*tau;V o=at(a,22),n=unit(o-r.o+r.y*30);Frame f=Frame::look(o,n).turn(Z,k*1.7f);
                for(int j=0;j<9;j++){float b=j/9.f*tau;V d=f.x*cosf(b)+f.y*sinf(b);vane(o+d*4.f,d+n*.28f,n,21,5.4f,rgb(0xfff6e8)*.92f,rgb(0xfffaf2),.12f,0,2,3,.5f);}
                Scope in(g,f);g.oval({0,0,5},{6.4f,6.4f,4.4f},Paint(0xf2b53a,MATTE,.8f),12,8);
            }
        }else if(c.scarf==3){
            Paint wool(c.wool,KNIT,.9f);
            g.patch(56,14,[&](float u,float v){float a=(u-.5f)*tau*.94f+pi,k=.86f-v*(.30f+.10f*cosf(a-pi));V q=skin(k,a)+out(k,a)*(16+10*v+5*sinf(a*9)*v);Vertex x(q,wool,Q{u*900,v*230,0,0});return x;},false,1);
            V knot=skin(.80f,0)+out(.80f,0)*20;g.oval(knot,{20,17,14},Paint(0xe0b04a,BRASS,.3f),18,12);
            Scope local(g,head);
            // wire spectacles, a little down the beak
            Paint wire(0xc99a45,BRASS,.25f);
            for(float s:{-1.f,1.f}){
                Frame f=Frame::look(eyeAt(s)+V{s*2,-7,EYE_R+7},unit(V{s*.22f,.10f,1}));
                g.tube(48,8,[&](float u){float a=u*tau;return four(f.at({cosf(a)*47,sinf(a)*44,0}),2.1f);},wire,Z);
                g.curve({four(f.at({s*46,8,0}),2.f),four(V{s*136,16,70},2.f),four(V{s*146,14,10},2.f)},wire,16,8);
                if(s>0)g.curve({four(f.at({-46,6,0}),2.f),four(V{0,8,143},2.2f),four(V{-(f.at({-46,6,0}).x),f.at({-46,6,0}).y,f.at({-46,6,0}).z},2.f)},wire,14,8);
            }
        }
    }
    void all(){body();tail();for(int i:{0,1}){leg(i);wing(i);}skull();wear();}
};
// Turn a performer into a bird underneath: short legs, broad shoulders, and wings that stay clear of a round belly.
inline const figure::Skirt& girth(const Pose& rest,const Plumage& look){
    static std::map<const Plumage*,std::unique_ptr<figure::Skirt>> all;static std::mutex lock;std::lock_guard<std::mutex> hold(lock);
    auto& s=all[&look];
    if(!s){
        s=std::make_unique<figure::Skirt>();Mesh none;Bird b(none,rest,look,0,0);b.R=b.rings();vector<V> x;
        for(int j=0;j<=90;j++)for(int i=0;i<108;i++)x.push_back(b.skin(j/110.f,i/108.f*tau)+b.out(j/110.f,i/108.f*tau)*12.f);
        s->read(x,rest.bone[HIPS].o,rest.bone[CHEST].o.y+70);
    }
    return *s;
}
inline void fledge(Part& p,const Plumage& look){
    Pose& r=p.rest;const float ground=r.bone[FOOT_L].o.y,k=.60f;
    const float drop=(r.bone[HIPS].o.y-ground)*(1-k);
    for(int j=0;j<JOINTS;j++){
        if(j==THIGH_L||j==THIGH_R||j==KNEE_L||j==KNEE_R||j==FOOT_L||j==FOOT_R){r.bone[j].o.y=ground+(r.bone[j].o.y-ground)*k;r.bone[j].o.x*=1.18f;}
        else r.bone[j].o.y-=drop;
    }
    for(int i:{0,1}){
        const float out=i?-34:34;
        for(int j=(i?CLAV_R:CLAV_L);j<=(i?WRIST_R:WRIST_L);j++)r.bone[j].o.x+=out;
        for(auto& digit:r.finger[i])for(auto& q:digit){q.x+=out;q.y-=drop;}
    }
    p.skirt=&girth(r,look);
}
template<class F=void(*)(Mesh&,const Pose&)> void feathered(Mesh& g,const Part& part,const Plumage& look,float t,F carry=[](Mesh&,const Pose&){}){
    Pose p=part.pose(t);
    if(watching){watching(part,p,t);carry(g,p);return;}
    Bird b(g,p,look,t,part.seed);b.all();carry(g,p);
}
// The bench: he, she and an elder; stances second by second, then close.
struct Aviary:Show {
    Score S{"hopes-and-copes"};
    LectureArt art;
    vector<Part> parts;
    const Plumage* looks[3]={&HIM,&HER,&ELDER};
    Aviary(){
        white=art.blank_();
        for(int k=0;k<3;k++){parts.emplace_back(ADA,S,-1,1.f+k);auto& p=parts.back();fledge(p,*looks[k]);p.place(-5,{(k-1)*640.f,0,0},k==0?.35f:k==1?-.3f:-.35f);
            p.at(-1).arms(DOWN).face(CALM).look({0,900,4000}).over(.1f);p.at(.6f).arms(WELCOME).face(DELIGHT).over(.4f);p.at(1.6f).left(ALOFT).right(HIP).face(BEAM).over(.4f);
            p.at(2.6f).arms(SHRUG).face(PLEAD).over(.4f);p.at(3.6f).left(HEART).right(DOWN).face(TENDER).over(.4f);p.at(4.6f).arms(VEE).face(SHOCK).over(.4f);p.at(5.6f).left(AHEAD).right(DOWN).face(ARCH).over(.4f);p.at(6.6f).arms(DOWN).face(SORROW).over(.4f);}
    }
    float duration()const override{return 17;}
    int cast()const override{return 4;}
    int shot(float t)override{return int(t);}
    void build(Mesh& g,int k,float t)override{
        if(k==3){if(t<13)g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*7000,v*4000-10,-1100},Paint(0x3a4560),Q{},Z);});g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*7000,0,1100-v*2200},Paint(0x3f5a48),Q{},Y);});return;}
        feathered(g,parts[k],*looks[k],fmodf(t,7));
    }
    Lens lens(float t)override{
        Lens l;l.target={0,500,0};l.eye={0,660,4300};l.width=2300;l.focus=4300;l.aperture=2;
        if(t>=7){int k=int(t-7)%3;V p{(k-1)*640.f,790,0};int way=int(t-7)/3;l.target=p;l.eye=p+(way==1?V{1500,30,700}:way==2?V{500,120,-1600}:V{0,20,1700});l.width=620;l.focus=1650;}
        return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.45f,.6f,.75f}),{1.5f,1.42f,1.3f},{0,600,0},1800);r.light.skyRGB={.26f,.29f,.38f};r.light.rimRGB={.6f,.8f,1.2f};return r.light;}
};
} // namespace jf::numbers
