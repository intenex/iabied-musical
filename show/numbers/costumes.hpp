#pragma once
// What the company wears. Everything is cut on the same tailored torso, sleeves and trousers as the everyday clothes
// (wardrobe.hpp), so it bends, breathes and creases with the body.
#include "wardrobe.hpp"
#include "score.hpp"

namespace jf::numbers {
enum class Whisker {NONE,HANDLEBAR,WALRUS,PENCIL,IMPERIAL};
enum class Specs {NONE,BROWLINE,HALFMOON,SHADES};
enum class Lid {NONE,TOPPER,SAILOR,BANDEAU,VEIL,BOBBLE,BEANIE,PEAKED,BERET,HARDHAT};
struct Outfit {
    // GOWN and MORNING: 1880s. COCKTAIL and SUIT: 1960s. CREW: a stagehand's own clothes and a headset.
    // FLAPPER and MIDDY: 1920s, a beaded dress and a sailor suit.
    // TWEED: a professor's suit and skirt, 1962. ROLLNECK: a black jumper and slim trousers.
    // PARKA, UNIFORM and HIVIS: out of doors today, zipped to the chin.
    enum Cut {OWN,GOWN,MORNING,COCKTAIL,SUIT,CREW,FLAPPER,MIDDY,TWEED,ROLLNECK,PARKA,UNIFORM,HIVIS} cut=OWN;
    V cloth{},second{},trim{};      // coat or gown, waistcoat or overskirt, piping
    V trousers=rgb(0x3d3a40);
    V hair{1,1,1};                  // a wash over the performer's own hair
    Whisker whisker=Whisker::NONE;
    bool hat=true;
    V feather=rgb(0xf1e2c2);
    Specs specs=Specs::NONE;
    bool tuxedo=false;              // a SUIT with satin lapels and a black bow tie
    Lid lid=Lid::NONE;              // anything on the head that isn't the period hat of a GOWN or a MORNING
    V skin{1,1,1};                  // a wash over the performer's own skin: one player, several people in a crowd
    V cast{1,1,1};                  // and over the shape of the face: its width, its length, the width of the jaw
    float hem=-.19f;                // how low a SUIT's coat hangs: -.95 for a laboratory coat
};
// Things only the moment knows: how far the skirt trails behind the hips, and a hat that has left the head.
struct Moment {
    V sway{};
    float ground=0;
    bool hatOff=false;
    Frame hat{};       // the brim's centre, when it is off
};

struct Wear:Costume {
    const Outfit& fit_;
    const Moment& now;
    Paint cloth,lining,braid;
    Wear(Mesh& out,Role id,const Pose& p,const Outfit& o,const Moment& m)
        :Costume(out,id,p),fit_(o),now(m),cloth(o.cloth,VELVET,.82f),lining(o.second,VELVET,.46f),braid(o.trim,BRASS,.38f){
        if(o.cut==Outfit::GOWN)outer=Paint(o.cloth*1.04f,VELVET,.80f);
        if(o.cut==Outfit::SUIT){outer=Paint(o.cloth,JERSEY,.84f);trousers=Paint(o.trousers,JERSEY,.84f);tee=Paint(0xf3eee2,CLOTH,.7f);}
        if(o.cut==Outfit::MIDDY){outer=Paint(o.cloth,JERSEY,.86f);tee=Paint(o.cloth,JERSEY,.86f);trousers=Paint(o.trousers,JERSEY,.84f);}
        if(o.cut==Outfit::MORNING){outer=Paint(o.cloth,JERSEY,.80f);trousers=Paint(o.trousers,JERSEY,.80f);tee=Paint(0xefe8da,CLOTH,.7f);}
    }
    // Black patent shoes instead of canvas ones.
    void shine(size_t from){
        for(int i=0;i<2;i++){
            Frame foot=b[i?FOOT_R:FOOT_L];
            for(size_t j=from;j<g.v.size();j++){
                auto& v=g.v[j];V q=foot.local(v.p.xyz);
                if(q.y>74||len(q*V{1,.5f,.6f})>150||int(v.p.w)==JERSEY||int(v.p.w)==SKIN)continue;
                float l=dot(V(v.c.xyz),V{.3f,.6f,.1f});
                v.c.xyz=V{.030f,.026f,.026f}+std::min(l,.25f)*V{.05f,.045f,.045f};v.n.w=.24f;
            }
        }
    }

    void dress(){
        if(fit_.cut==Outfit::OWN){build();return;}
        switch(fit_.cut){
            case Outfit::GOWN:gown();break;
            case Outfit::COCKTAIL:cocktail();break;
            case Outfit::SUIT:suit();break;
            case Outfit::CREW:crew();break;
            case Outfit::FLAPPER:flapper();break;
            case Outfit::MIDDY:middy();break;
            default:morning();
        }
        head_();
    }
    // The face, the hair, and whatever is worn on the head.
    void head_(){
        size_t start=g.v.size();
        LipRows lips;
        {Scope skull(g,head);Groom(face,g,pose.fringe,pose.knot).portrait(&lips);}
        size_t end=g.v.size();
        const bool dyed=fabsf(fit_.hair.x-1)+fabsf(fit_.hair.y-1)+fabsf(fit_.hair.z-1)>.01f;
        // The few loose curls on the crown take the dyed colour of the locks around them, a little lighter or darker as they were.
        vector<size_t> loose;V locks{};float many=0;
        for(size_t i=start;i<end;i++){
            auto& v=g.v[i];
            if(int(v.p.w+.5f)!=HAIR)continue;
            if(dyed&&v.n.w>=0&&v.uv.x>=-2&&fit_.hair.x<=5){V q=head.local(v.p.xyz);if(q.y>62||q.z<40){loose.push_back(i);continue;}} // not a brow, nor a lash
            // The main locks carry their tone packed into n.w, and the shader reads that instead of the colour. Unpack it to dye them.
            if(v.n.w<0&&dyed){
                const float packed=floorf(-v.n.w),tone=(packed-1)/2048;const int comb=std::max(0,int(floorf((v.uv.x+4)/64)));
                const bool him=(comb>=5&&comb<=10)||comb==17||comb==18||comb==20;
                v.c.xyz=tone>.0001f?V{powf(tone,2.2f),powf(tone*(him?34/47.f:29/39.f),2.2f),powf(tone*(him?28/47.f:27/39.f),2.2f)}:V(v.c.xyz);v.n.w=-v.n.w-packed;
                if(fit_.hair.x>5)v.c.xyz=V{.92f,.90f,.86f}*(.72f+.9f*tone);else v.c.xyz*=fit_.hair; // past five it is simply white
                locks+=v.c.xyz;many++;
            }else if(fit_.hair.x>5)v.c.xyz=V{.84f,.81f,.76f}; // brows and moustache too
            else v.c.xyz*=dyed?V{powf(fit_.hair.x,.6f),powf(fit_.hair.y,.6f),powf(fit_.hair.z,.6f)}:V{1,1,1}; // brows and stray hairs follow part of the way
        }
        if(many>0)for(size_t i:loose){auto& c=g.v[i].c;const float light=dot(V(c.xyz),V{.21f,.72f,.07f})/.075f;c.xyz=locks/many*std::clamp(.55f+.45f*light,.7f,1.5f);}
        if(fit_.whisker!=Whisker::NONE)whiskers(lips.top);
        if(fit_.specs!=Specs::NONE)spectacles();
        if(fit_.cut==Outfit::COCKTAIL)bouffant(start,end);
        if(fit_.cut==Outfit::CREW)headset();
        if(fit_.lid>=Lid::BOBBLE)outdoors(start,end);
        else if(fit_.lid!=Lid::NONE)lids(start,end);
        if(fit_.hat&&(fit_.cut==Outfit::GOWN||fit_.cut==Outfit::MORNING)){
            Frame worn=fit_.cut==Outfit::GOWN?Frame{{4,63,-14}}.turn(X,-.16f).turn(Z,-.13f):Frame{{0,61,-13}}.turn(X,-.05f);
            Frame at=now.hatOff?now.hat:head*worn;
            if(!now.hatOff||fit_.cut==Outfit::GOWN)tuck(start,end,head*worn);
            Scope s(g,at);
            if(fit_.cut==Outfit::GOWN)picture();else bowler();
        }
    }
    // Hair goes up inside the crown instead of through it.
    void tuck(size_t a,size_t b,Frame hat){
        bool tall=fit_.cut==Outfit::GOWN;
        float rx=tall?103:101,rz=tall?115:113,high=tall?132:108;
        if(now.hatOff)return;
        float inv=1/dot(hat.x,hat.x);
        for(size_t i=a;i<b;i++){
            auto& v=g.v[i];
            if(int(v.p.w)!=HAIR)continue;
            V q=hat.local(v.p.xyz)*inv;
            if(q.y<-8)continue;
            float in=ss(-8,8,q.y);
            float r=hypotf(q.x/rx,q.z/rz);
            float limit=.93f*root(1-sq(sat((q.y-high*.42f)/(high*.62f))));
            if(r>limit){float k=limit/r;V t=q;t.x*=k;t.z*=k;q=mix(q,t,in);}
            q.y=fminf(q.y,high*.93f);
            v.p.xyz=hat.at(q);
        }
    }

    // ------------------------------------------------------------ hats
    void bowler(){
        Paint felt(0x24201f,VELVET,.72f),band(0x15110f,VELVET,.4f);
        auto shape=[&](float a,float t){
            // Up the outside of the crown: a straight wall, then the round top.
            float y=t<.45f?t/.45f*62:62+52*sinf((t-.45f)/.55f*pi*.5f);
            float r=t<.45f?1:cosf((t-.45f)/.55f*pi*.5f);
            r=powf(sat(r),.62f);
            return V{105*r*sinf(a),y,117*r*cosf(a)};
        };
        g.patch(64,30,[&](float u,float t){V p=shape(u*tau,t);return Vertex(p,felt,Q{u*690,t*190,3.2f,0});},true);
        g.patch(64,4,[&](float u,float t){V p=shape(u*tau,.02f+.20f*t);V o=unit(V{p.x,0,p.z});return Vertex(p+o*(2.2f+.8f*sinf(pi*t)),band,Q{u*690,t*28,2,0});},true);
        // A bow on the left of the band.
        for(int s:{-1,1})g.patch(8,6,[&](float u,float t){return Vertex(V{107.f+5*sinf(pi*t),14+11*(t-.5f)*(.5f+u),s*(3+15*u)},band,Q{u*20,t*20,2,0});},false,float(s));
        // The brim curls up at the sides and dips front and back.
        auto brim=[&](float a,float r){
            float side=sq(sinf(a));
            float w=1+.30f*r,roll=r*r*(9+19*side)-3.5f*r*(1-side);
            return V{105*w*sinf(a),roll,117*w*cosf(a)};
        };
        for(int face:{1,-1})g.patch(72,9,[&](float u,float t){return Vertex(brim(u*tau,t)+Y*(face*1.6f),felt.tint(face>0?1.f:.72f),Q{u*760,t*36,3.2f,0});},true,float(-face));
        g.tube(80,8,[&](float u){return four(brim(u*tau,1),3.1f);},band);
    }
    // A picture hat: a great swept brim, three ostrich plumes, a buckle and roses.
    void picture(){
        Paint felt(fit_.cloth*.72f,VELVET,.8f),ribbon(fit_.trim,VELVET,.42f);
        auto brim=[&](float a,float r){
            float lift=ss(.1f,1,sinf(a-.35f)); // swept up on her left
            float w=1+r*(1.02f-.30f*lift);
            float y=r*r*(104*lift-26*(1-lift))+7*sinf(3*a+.4f)*r*r;
            return V{106*w*sinf(a),y,118*w*cosf(a)};
        };
        auto crown=[&](float a,float t){
            float bulge=1+.07f*sinf(pi*sat(t/.8f));
            float r=(t<.72f?1:powf(sat(1-sq((t-.72f)/.28f)),.42f))*bulge;
            float y=t<.72f?t/.72f*118:118+22*sinf((t-.72f)/.28f*pi*.5f);
            return V{106*r*sinf(a),y,118*r*cosf(a)};
        };
        g.patch(64,30,[&](float u,float t){return Vertex(crown(u*tau,t),felt,Q{u*690,t*210,3.2f,0});},true);
        for(int face:{1,-1})g.patch(96,16,[&](float u,float t){
            float gather=face<0?.05f*sinf(u*tau*46):0;
            return Vertex(brim(u*tau,t)+Y*(face*2.f),(face>0?felt:Paint(fit_.second,VELVET,.46f)).tint(1+gather),Q{u*1100,t*110,face>0?3.2f:2.f,0});
        },true,float(-face));
        g.tube(110,8,[&](float u){return four(brim(u*tau,1),3.6f);},braid);
        g.patch(72,8,[&](float u,float t){V p=crown(u*tau,.03f+.24f*t);V o=unit(V{p.x,0,p.z});
            return Vertex(p+o*(3+2.4f*sinf(pi*t)+1.1f*sinf(9*t+3*sinf(u*tau))),ribbon,Q{u*690,t*44,2,0});},true);
        {   // buckle
            Scope at(g,Frame::look({62,24,102},{.52f,.05f,.85f}));
            for(int s:{-1,1}){g.rod({s*17.f,-20,2},{s*17.f,20,2},3.4f,braid,8);g.rod({-17,s*20.f,2},{17,s*20.f,2},3.4f,braid,8);}
        }
        auto rose=[&](V p,float r,V c){
            for(int j=0;j<16;j++){
                float a=j*2.4f,q=r*sqrtf(j/15.f)*.72f;
                V o={q*cosf(a),q*sinf(a)*.8f,r*.55f*(1-j/17.f)};
                Scope petal(g,Frame{p+o}.turn(Z,a).turn(Y,.5f*q/r));
                g.oval({0,0,0},{r*.34f,r*.30f,r*.16f},Paint(c*(.78f+.3f*(1-j/16.f)),VELVET,.5f),10,6);
            }
        };
        rose(V{98,30,58},25,rgb(0xe39aa0));rose(V{112,22,18},21,rgb(0xf0c7a0));rose(V{84,20,86},17,rgb(0xd9717c));
        // The plumes spring from the band on her right, rise over the crown and curl at the tips.
        const V root={-88,34,52};
        const V paths[3][5]={
            {root,{-120,120,40},{-96,214,-20},{-10,262,-86},{70,238,-120}},
            {root,{-150,82,10},{-190,150,-70},{-170,190,-170},{-96,176,-226}},
            {root+V{10,0,10},{-104,110,96},{-60,190,92},{16,222,64},{68,196,34}}};
        for(int k=0;k<3;k++)plume(paths[k],k==1?74.f:62.f,fit_.feather*(k==1?.92f:1.f),k);
    }
    void plume(const V* way,float width,V colour,int seed){
        auto at=[&](float t){float f=t*4;int i=std::min(3,int(f));float u=f-i;
            V a=way[std::max(0,i-1)],b=way[i],c=way[i+1],d=way[std::min(4,i+2)];return cat(a,b,c,d,u);};
        V sway=V{pose.lagX*.5f,0,pose.lagY*.3f};
        g.tube(22,6,[&](float t){return four(at(t)+sway*t*t,2.4f*(1-.75f*t));},Paint(colour*.8f,MATTE,.6f));
        Dice d{uint32_t(977+seed*31)};d();
        constexpr int n=150;
        for(int j=0;j<n;j++){
            float t=.05f+.95f*j/n;
            V p=at(t)+sway*t*t,q=at(std::min(1.f,t+.02f))+sway*t*t;
            V run=unit(q-p),side=unit(cross(run,V{.2f,.3f,1}),X),up=cross(side,run);
            float w=width*(.42f+.58f*sinf(pi*sat(.12f+.86f*t)))*(1-.35f*t);
            for(int s:{-1,1}){
                float r1=d(),r2=d(),r3=d();
                V tip=side*(s*w*(.8f+.35f*r1))+run*(w*(.55f+.3f*r2))-up*(w*(.42f+.5f*r3));
                V mid=side*(s*w*.55f)+run*(w*.22f)+up*(w*.10f);
                float tone=.86f+.22f*r2;
                g.tube(5,4,[&](float u){return four(p+mid*(2*u*(1-u))+tip*(u*u),(3.6f*(1-u)+.7f)*(.8f+.4f*r1));},Paint(colour*tone,VELVET,.85f),up,.35f);
            }
        }
    }
    // ------------------------------------------------------------ whiskers
    void whiskers(size_t row){
        // Rooted in the skin over the upper lip, so it rides the words.
        constexpr int n=LipRows::columns;
        auto lip=[&](float u){float f=sat(u)*(n-1);int i=std::min(int(f),n-2);return mix(V(g.v[row+i].p.xyz),V(g.v[row+i+1].p.xyz),f-i);};
        V centre=lip(.5f);
        float flip=dot(lip(1)-lip(0),head.x)<0?-1:1;
        V hx=unit(head.x),hy=unit(head.y),hz=unit(head.z);
        auto kind=fit_.whisker;
        V tone=fit_.hair.x>5?V{.66f,.64f,.61f}:rgb(0x2a1a13)*fit_.hair;
        Dice d{uint32_t(41+int(kind)*17)};d();
        int count=kind==Whisker::PENCIL?90:kind==Whisker::WALRUS?300:210;
        for(int s:{-1,1})for(int j=0;j<count;j++){
            float a=d(),b=d(),c=d(),e=d();
            float u=a*a*.2f+a*.8f;                       // root along the lip, centre to corner
            V root=lip(.5f+.5f*s*flip*u*.86f)+hy*(3+(kind==Whisker::PENCIL?2.5f:8.5f)*b)+hz*(1.0f+2.2f*(1-fabsf(2*b-1)));
            V tip;float r=.62f;
            if(kind==Whisker::HANDLEBAR){
                float reach=34+26*c;
                tip=root+hx*(s*(reach-6*u*20*.2f))-hy*(7+5*b)+hz*(-7*c);
                V curl=root+hx*(s*(reach+13+6*c))+hy*(13+9*c)-hz*(12+5*c);
                V mid=root+hx*(s*reach*.55f)-hy*(8+3*b)+hz*4;
                vector<Q> way={four(root,r*.9f),four(mid,r*1.25f),four(tip,r),four(curl,r*.35f)};
                g.curve(way,Paint(tone*(.8f+.6f*e),HAIR,.5f),9,4);
                continue;
            }
            if(kind==Whisker::WALRUS){
                tip=root+hx*(s*(5+15*u+5*c))-hy*(13+7*c+5*u)+hz*(3+2*c-6*u);r=.72f;
            }else if(kind==Whisker::PENCIL){
                tip=root+hx*(s*(9+4*c))-hy*(1.5f+2*u)+hz*(-1.6f*u);r=.5f;
            }else{
                tip=root+hx*(s*(16+9*c))+hy*(5*u*u*2-3)+hz*(1-7*u);
            }
            V mid=mix(root,tip,.5f)+hz*2.6f+hy*1.2f;
            g.curve({four(root,r*.9f),four(mid,r*1.2f),four(tip,r*.3f)},Paint(tone*(.8f+.6f*e),HAIR,.5f),6,4);
        }
        if(kind==Whisker::IMPERIAL){
            // and a pointed tuft under the lip
            V chin=centre-hy*31+hz*1;
            for(int j=0;j<110;j++){
                float a=d()*2-1,b=d(),c=d();
                V root=chin+hx*(a*6.f*(1-.4f*b))-hy*(b*9)-hz*(fabsf(a)*1.4f);
                g.curve({four(root,.6f),four(root-hy*(9+6*c)+hz*3,.75f),four(chin-hy*(27+8*c)+hx*a*1.2f+hz*3,.25f)},Paint(tone*(.8f+.6f*d()),HAIR,.5f),6,4);
            }
        }
    }

    // ------------------------------------------------------------ the Debunker
    void gown(){
        Paint lace(0xf3e7d2,CLOTH,.7f);
        // Boned bodice, a little proud of the body.
        constexpr float WAIST=.375f;
        auto bodice=[&](float a,float t,float d=0){
            float cinch=8*bell((t-.42f)/.10f);
            return trunk(a,t,0,6-cinch+d);
        };
        g.patch(98,46,[&](float u,float t){float a=(u-.5f)*tau;return Vertex(bodice(a,mix(WAIST-.03f,1.f,t)),cloth,Q{a*128,t*300,0,0});},true);
        for(int j=-3;j<=3;j++){
            // Seams narrow towards the waist.
            g.tube(36,6,[&](float t){float a=j*(.30f+.13f*t);return four(bodice(a,mix(WAIST,.80f-.05f*abs(j),t),.6f),1.3f);},Paint(fit_.cloth*1.7f,VELVET,.5f));
        }
        // A plastron of pleated silk with a row of gold buttons.
        g.patch(30,40,[&](float u,float t){
            float a=(u-.5f)*(.34f+.50f*t*t),v=mix(WAIST+.01f,.965f,t);
            return Vertex(bodice(a,v,3.2f+1.4f*fabsf(sinf(u*pi*7))),lining,Q{a*128,t*300,2,0});
        });
        for(int s:{-1,1})g.tube(40,7,[&](float t){float a=.5f*s*(.34f+.50f*t*t);return four(bodice(a,mix(WAIST+.01f,.965f,t),4.2f),2.7f);},braid);
        for(int j=0;j<7;j++){V p=bodice(0,WAIST+.05f+j*.077f,7);g.oval(p,{5.6f,5.6f,4.4f},braid,16,10);}
        // Lace at the neck: two standing ruffles and a cameo.
        for(int k=0;k<2;k++)g.patch(220,6,[&](float u,float t){
            float a=(u-.5f)*tau;V base=trunk(a,.985f,0,2);V out=chest.dir({sinf(a),0,cosf(a)});
            float wave=sinf(u*tau*26+k*1.6f);
            V p=base+out*((15+5*k)*t+4.5f*wave*t)+chest.y*((k?-1.f:1.f)*(k?13.f:21.f)*t-2);
            return Vertex(p,lace.tint(1-.16f*(1-t)-.06f*wave),Q{u*900,t*24,0,0});
        },true);
        {
            V p=bodice(0,.955f,12);Scope at(g,Frame::look(p,chest.z,chest.y));
            g.oval({0,0,0},{15,19,6},braid,26,12);g.oval({0,0,3.4f},{11.5f,15.4f,4.4f},Paint(0xc4705f,GLAZE,.3f),24,12);
            g.oval({0,1,6.6f},{5.6f,8.6f,2.2f},Paint(0xf7ead8,GLAZE,.4f),16,10);
        }
        skirt(WAIST);
        costumeSleeve=.90f;
        for(int i=0;i<2;i++){
            int arm=i?UPPER_R:UPPER_L;float s=i?-1:1;
            limb(b[arm].o,b[arm+1].o,b[arm+2].o,s,true);
            // Leg-of-mutton puff, gathered at the shoulder and above the elbow.
            V top=b[arm].o,elbow=b[arm+1].o;V axis=unit(elbow-top);
            Frame f=Frame::look(top+axis*52+chest.x*(s*4)+chest.y*6,axis,chest.z);
            {Scope puff(g,f);
            g.patch(72,26,[&](float u,float t){
                float a=u*tau,z=mix(-86.f,78.f,t),r=root(1-sq(2*t-1));
                r=powf(sat(r),.62f)*(79-10*t);
                float pleat=(3.6f*sinf(a*17+2*sinf(3*a))+2.2f*sinf(a*29))*(.35f+.9f*fabsf(2*t-1));
                return Vertex(V{(r+pleat)*sinf(a),(r+pleat)*cosf(a),z},cloth.tint(1.06f),Q{u*520,t*170,0,0});
            },true,-1);
            g.tube(40,7,[&](float u){return four(V{52*sinf(u*tau),52*cosf(u*tau),80},3.2f);},braid);}
            Hand(g,pose,face,w,i).build(&fit);
            V wr=b[arm+2].o,fore=unit(wr-elbow);
            Scope frill(g,Frame::look(mix(elbow,wr,.93f),fore,chest.y));
            g.patch(120,5,[&](float u,float t){
                float a=u*tau,wave=sinf(a*15);float r=30+23*t+4*wave*t;
                return Vertex(V{r*sinf(a),r*cosf(a),-8+20*t},lace.tint(1-.10f*wave),Q{u*300,t*28,0,0});
            },true,-1);
        }
        costumeSleeve=0;
        neck();
    }
    void skirt(float waist){
        // The hem is on the floor and follows the hips a beat late.
        V hip=b[HIPS].o;
        V flat=unit(V{b[HIPS].z.x,0,b[HIPS].z.z},Z),right=cross(Y,flat);
        float hem=now.ground+14;
        auto surface=[&](float a,float v,float d){
            V top=trunk(a,waist,0,4);
            float y=mix(top.y,hem,v);
            V dir=right*sinf(a)+flat*cosf(a);
            float back=ss(.1f,-.9f,cosf(a));
            float r=138+118*ss(0,.34f,v)+205*powf(v,1.25f);
            r*=k;
            r+=back*(96*bell((v-.14f)/.13f)+70*ss(.2f,1,v)); // the bustle and a short train
            // Pleats open as they fall.
            float p=sinf(a*15+1.7f*sinf(a*2)+.8f*v),q=sinf(a*31+2.4f*sinf(a*3));
            r+=ss(.02f,.9f,v)*(17*p+6*q)*(1-.3f*back)+3.2f*q*(1-v)*ss(0,.05f,v)+d;
            V axis=V{hip.x,y,hip.z}+now.sway*(v*v*(.55f+.45f*v));
            V p3=axis+dir*r;
            return mix(top,p3,ss(0,.085f,v));
        };
        g.patch(260,64,[&](float u,float v){float a=u*tau;return Vertex(surface(a,v,0),cloth.tint(1-.10f*(1-v)),Q{u*2100,v*900,0,0});},true,-1);
        // Knife-pleated flounce and two rows of braid at the hem.
        g.patch(420,8,[&](float u,float v){float a=u*tau;float saw=fabsf(fmodf(u*105,1.f)*2-1);
            return Vertex(surface(a,.865f+.135f*v,6+8*saw+5*v),lining.tint(.84f+.2f*saw),Q{u*2600,v*110,2,0});},true,-1);
        for(float v:{.862f,.845f})g.tube(220,6,[&](float u){return four(surface(u*tau,v,8),v>.85f?4.4f:2.2f);},braid);
        // The overskirt is caught up at both hips and falls in swags.
        auto swag=[&](float a){
            float side=powf(fabsf(sinf(a)),6);
            float front=ss(0,1,cosf(a));
            return .50f-.27f*side+.05f*front;
        };
        auto over=[&](float a,float t,float d){
            float v=.006f+swag(a)*t;
            float fold=sinf(26*t-7*cosf(2*a)*t)*bell((fabsf(sinf(a))-.72f)/.5f);
            return surface(a,v,13+7*fold*t+10*sinf(pi*t)+d);
        };
        g.patch(230,48,[&](float u,float t){float a=u*tau;return Vertex(over(a,t,0),lining,Q{u*1900,t*430,2,0});},true,-1);
        g.tube(230,7,[&](float u){return four(over(u*tau,1,1),4.6f);},braid);
        for(int j=0;j<150;j++){
            float a=j*tau/150;V p=over(a,1,2);
            g.rod(p,p-Y*21,2.1f,braid.tint(.92f),5);
        }
        for(int s:{-1,1}){
            V p=over(s*pi*.5f,.96f,12);
            Scope at(g,Frame::look(p,right*float(s),Y));
            for(int j=0;j<3;j++){Scope loop(g,Frame{}.turn(Z,(j-1)*.95f+pi));g.curve({Q{0,0,0,9},Q{-15,24,12,13},Q{0,44,14,13},Q{15,24,12,13},Q{0,0,2,9}},Paint(fit_.trim,VELVET,.45f),18,10,Z,.4f);}
            g.oval({0,0,10},{11,11,8},braid,16,10);
        }
        // Sash.
        g.patch(98,8,[&](float u,float t){float a=u*tau;V p=trunk(a,waist-.018f+.055f*t,0,7+2.6f*sinf(pi*t)+1.2f*sinf(9*t));return Vertex(p,Paint(fit_.trim,VELVET,.45f),Q{u*800,t*30,2,0});},true);
        size_t shoes=g.v.size();for(int i=0;i<2;i++){Scope foot(g,b[i?FOOT_R:FOOT_L]);Footwear{g,who,i?-1:1}.build();}
        shine(shoes);
    }

    // The seat takes the light like cloth hanging from the waist, not like the underside of a ball.
    void seat(size_t below){
        for(size_t j=below;j<g.v.size();j++){
            auto& v=g.v[j];V q=b[HIPS].local(v.p.xyz)-V{0,4,0};
            if(int(v.p.w)!=JERSEY||fabsf(sq(q.x/(143*w))+sq(q.y/(96*k))+sq(q.z/(93*w))-1)>.02f)continue;
            V n=v.n.xyz;float down=std::max(0.f,-dot(n,b[HIPS].y));
            v.n.xyz=unit(n+b[HIPS].y*(down*.86f)+b[HIPS].z*(down*(q.z>0?.5f:-.5f)));
        }
    }
    // ------------------------------------------------------------ the Hopefuls
    void morning(){
        size_t below=g.v.size();
        Paint coat=outer,silk(fit_.cloth*.55f,VELVET,.38f),shirt=tee,vest(fit_.second,VELVET,.44f);
        lowerBody();
        shine(below);
        seat(below);
        g.patch(98,40,[&](float u,float t){float a=(u-.5f)*tau;return Vertex(trunk(a,mix(.36f,1.f,t),0,-2),shirt,Q{a*128,t*380,0,0});},true);
        // Waistcoat: a deep V over the shirt front, two points at the hem.
        auto vee=[&](float a){return mix(.70f,.985f,ss(.02f,.62f,fabsf(a)));};
        auto low=[&](float a){return .108f-.055f*bell((fabsf(a)-.15f)/.13f)+.03f*ss(.5f,1.6f,fabsf(a));};
        auto front=[&](float a,float t,float d){return trunk(a,mix(low(a),vee(a),t),0,5+d);};
        g.patch(110,48,[&](float u,float t){float a=(u-.5f)*tau;
            float figure=.5f+.5f*sinf(a*46)*sinf(t*62);
            return Vertex(front(a,t,0),vest.tint(.94f+.13f*figure),Q{a*128,t*300,2,0});},true);
        g.tube(120,7,[&](float u){float a=(u-.5f)*2.6f;return four(front(a,1,.8f),2.4f);},braid.tint(.9f));
        g.tube(60,6,[&](float t){return four(front(.035f,t,.8f),1.3f);},Paint(fit_.second*.55f));
        for(int j=0;j<5;j++){V p=front(-.01f,.07f+j*.20f,4.2f);g.oval(p,{6.2f,6.2f,4},braid,18,10);}
        {   // watch chain
            V a=front(-.01f,.47f,6),z=front(.62f,.28f,5),m=mix(a,z,.5f)-chest.y*27+chest.z*8;
            g.curve({four(a,2.2f),four(m,2.2f),four(z,2.2f)},braid,40,7);
        }
        // Wing collar and cravat.
        g.patch(80,6,[&](float u,float t){float a=mix(.20f,tau-.20f,u);V p=trunk(a,.992f,0,-1.5f)+chest.y*(25*t)-chest.dir({sinf(a),0,cosf(a)})*(3.f*t);
            return Vertex(p,Paint(0xfbf6ea,CLOTH,.6f),Q{u*400,t*25,0,0});},false);
        for(int s:{-1,1}){
            V p=trunk(s*.22f,.992f,0,2);
            Scope at(g,Frame{p,chest.x*float(s),chest.y,chest.z});
            g.patch(5,5,[&](float u,float t){return Vertex(V{2+17*u*(1-t*.25f),25-23*t*(.35f+.65f*u),2+9*u*(1-t)+3*t},Paint(0xfbf6ea,CLOTH,.6f),Q{u*20,t*20,0,0});},false,float(s));
        }
        {
            V p=trunk(0,.955f,0,10);Scope at(g,Frame::look(p,chest.z+chest.y*.15f,chest.y));
            Paint tie(fit_.trim,VELVET,.42f);
            for(int s:{-1,1}){
                g.patch(12,14,[&](float u,float t){float a=t*tau;float r=.35f+.65f*ss(0,.7f,u);
                    return Vertex(V{s*(6+37*u),19*r*sinf(a),6*r*cosf(a)+4+2*sinf(u*9)},tie,Q{u*40,t*60,2,0});},true,float(-s));
            }
            g.oval({0,0,7},{9.5f,11,8},tie.tint(1.1f),18,12);
        }
        // The coat closes on one button and curves away to the tails.
        auto open=[&](float t){
            float e=mix(.42f,.70f,ss(.44f,.93f,t));
            return e+1.42f*powf(ss(.40f,-.02f,t),.8f);
        };
        auto body=[&](float a,float t,float d){
            float below=sat(-t/.52f);
            V p=trunk(a,std::max(t,0.f),1,3+d);
            if(below>0){
                V leg=unit(b[KNEE_L].o-b[THIGH_L].o)+unit(b[KNEE_R].o-b[THIGH_R].o);
                V down=unit(mix(-b[HIPS].y,unit(leg),.35f));
                float wave=7*sinf(5*a+.6f);
                float vent=15*bell((a-pi)/.045f);
                p+=(down*250+b[HIPS].dir({(26+wave-vent)*sinf(a),0,(30+wave-vent)*cosf(a)})+now.sway*.5f)*below;
            }
            return p;
        };
        g.patch(124,96,[&](float u,float v){
            float t=mix(-.52f,1.f,v),e=open(t);float a=mix(e,tau-e,u);
            return Vertex(body(a,t,0),coat,Q{a*150,t*480,0,0});
        });
        // The inside of the tails, lined.
        g.patch(80,30,[&](float u,float v){float t=mix(-.52f,.20f,v),e=open(t)+.01f;float a=mix(e,tau-e,u);return Vertex(body(a,t,-4),fit_.hat?vest.tint(.7f):coat.tint(1.5f),Q{a*150,t*480,2,0});},false,-1);
        for(int s:{-1,1})g.tube(90,7,[&](float v){float t=mix(-.52f,.97f,v),e=open(t);return four(body(s>0?e:tau-e,t,.5f),2.5f);},silk);
        g.tube(80,7,[&](float u){float e=open(-.52f);return four(body(mix(e,tau-e,u),-.52f,0),2.4f);},silk);
        for(int s:{-1,1}){
            // Peaked lapels faced in silk.
            auto lapel=[&](float u,float t){
                float v=mix(.42f,.965f,t);
                float wide=(.10f+.30f*ss(0,.62f,t))*(1-.50f*ss(.70f,.76f,t)*(1-ss(.80f,1,t)*.5f));
                float a=open(v)-.02f+u*wide;
                return trunk(s*a,v,1,6+7*sinf(pi*fminf(1,u*1.2f))+2*(1-u));
            };
            g.patch(16,52,[&](float u,float t){return Vertex(lapel(u,t),silk.tint(1.1f),Q{u*60,t*250,2,0});},false,float(s));
            g.tube(52,6,[&](float t){return four(lapel(1,t),1.9f);},silk.tint(.8f));
        }
        g.tube(70,12,[&](float u){float a=mix(.80f,tau-.80f,u);return four(trunk(a,.985f,1,3)+chest.y*7,11.5f);},silk.tint(1.05f),chest.y,1.5f);
        {   // a carnation in the buttonhole
            V p=trunk(open(.80f)+.20f,.80f,1,16);Scope at(g,Frame::look(p,chest.z+chest.x*.3f,chest.y));
            Dice d{9};d();
            for(int j=0;j<26;j++){float a=j*2.4f,q=13*sqrtf(j/26.f);Scope petal(g,Frame{{q*cosf(a),q*sinf(a),7-6*j/26.f}}.turn(Z,a).turn(Y,.7f));
                g.oval({0,0,0},{6,4.6f,2.2f},Paint(rgb(0xf4efe2)*(.86f+.2f*d()),VELVET,.6f),8,6);}
            g.rod({0,-6,2},{-3,-32,-3},1.6f,Paint(0x4e6b3a),6);
        }
        neck();
        costumeSleeve=.905f;
        for(int i=0;i<2;i++){
            int arm=i?UPPER_R:UPPER_L;
            limb(b[arm].o,b[arm+1].o,b[arm+2].o,i?-1:1,true);
            Hand(g,pose,face,w,i).build(&fit);
            V wr=b[arm+2].o,elbow=b[arm+1].o,fore=unit(wr-elbow);
            Frame hand=b[arm+2];
            Scope cuff(g,Frame::look(mix(elbow,wr,.90f),fore,hand.y));
            g.patch(48,6,[&](float u,float t){float a=u*tau;float r=1-.0f*t;return Vertex(V{(33.5f)*r*sinf(a),(28.5f)*r*cosf(a),-10+32*t},shirt,Q{u*200,t*32,0,0});},true,-1);
            g.tube(48,6,[&](float u){float a=u*tau;return four(V{33.5f*sinf(a),28.5f*cosf(a),22},1.5f);},shirt);
            g.oval({(i?1.f:-1.f)*0,-30,12},{5,4,5},braid,14,8);
        }
        costumeSleeve=0;
    }
#include "sixties.hpp"
#include "twenties.hpp"
#include "outdoors.hpp"
};
} // namespace jf::numbers
