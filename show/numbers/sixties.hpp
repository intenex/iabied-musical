// The wardrobe of Studio Nine, 1962. Part of struct Wear (costumes.hpp includes it inside the struct).

    // ------------------------------------------------------------ the Hostess: a full-skirted cocktail dress
    static constexpr float KNEE_HEM=372;    // height of the hem over the floor
    void cocktail(){
        Paint satin(fit_.cloth,VELVET,.42f),sash(fit_.second,VELVET,.38f),pearl(0xf6efe4,GLAZE,.22f),net(0xfaf1ea,CLOTH,.7f);
        constexpr float WAIST=.375f;
        auto bodice=[&](float a,float t,float d=0){return trunk(a,t,0,5-9*bell((t-.42f)/.11f)+d);};
        g.patch(98,46,[&](float u,float t){float a=(u-.5f)*tau;return Vertex(bodice(a,mix(WAIST-.03f,1.f,t)),satin,Q{a*128,t*300,2,0});},true);
        for(int s:{-1,1})g.tube(30,6,[&](float t){return four(bodice(s*(.42f+.16f*t),mix(WAIST,.80f,t),.4f),1.1f);},satin.tint(.72f));
        // A folded satin collar round a wide neckline.
        g.patch(120,10,[&](float u,float v){
            float a=(u-.5f)*tau;V out=chest.dir({sinf(a),0,cosf(a)});
            float roll=sinf(pi*v);
            return Vertex(trunk(a,1.f-.072f*v,0,5+7*roll)+out*(2*roll)+chest.y*(5*roll*(1-v)),sash.tint(1.02f),Q{u*800,v*40,2,0});
        },true,-1);
        // Pearls lying at the base of the neck.
        for(int j=0;j<44;j++){float a=(j/44.f-.5f)*tau;float front=sat(cosf(a));
            g.oval(trunk(a,1,0,1.5f)+chest.y*(11-9*front)-chest.dir({sinf(a),0,cosf(a)})*(13-9*front),{6.4f,6.4f,6.4f},pearl,14,10);}
        bell_(WAIST,satin,net);
        // Sash, and a bow on her left hip.
        g.patch(98,10,[&](float u,float t){float a=u*tau;V p=trunk(a,WAIST-.028f+.088f*t,0,5.5f+3.0f*sinf(pi*t)+1.1f*sinf(11*t));return Vertex(p,sash,Q{u*800,t*42,2,0});},true);
        {
            V p=trunk(.62f,WAIST+.012f,0,11);Scope at(g,Frame::look(p,chest.dir({sinf(.62f),0,cosf(.62f)}),chest.y));
            for(int s:{-1,1}){
                g.curve({Q{0,0,2,7},Q{s*34.f,15,12,20},Q{s*62.f,6,9,24},Q{s*40.f,-12,5,16},Q{0,0,2,7}},sash,22,12,Z,.42f);
                g.curve({Q{0,0,2,8},Q{s*12.f,-46,10,15},Q{s*26.f,-116,14+now.sway.z*.12f,21},Q{s*30.f,-150,15+now.sway.z*.16f,19}},sash.tint(.94f),20,12,Z,.22f);
            }
            g.oval({0,0,11},{13,12,9},sash.tint(1.08f),18,12);
        }
        legs();
        evening(Paint(0xf4efe6,VELVET,.5f),&satin);
        neck();
    }
    // Bare shoulders and evening gloves to over the elbow, with a short cape sleeve if the dress has one.
    void evening(Paint kid,const Paint* cape){
        costumeSleeve=.84f;
        for(int i=0;i<2;i++){
            int arm=i?UPPER_R:UPPER_L;float s=i?-1:1;
            V A=b[arm].o-chest.x*(s*9)-chest.y*7,E=b[arm+1].o,W=b[arm+2].o;
            float upper=len(E-A),lower=len(W-E);
            V up=unit(E-A),low=unit(W-E),tangent=unit(up+low,up),inside=unit(low-up,Z);
            float half=acosf(std::clamp(dot(up,low),-1.f,1.f))*.5f,ca=cosf(half),sa=sinf(half);
            auto axis=[&](float q){ // millimetres from the elbow
                float arc=fabsf(q)<40?.5f*(40+q*q/40):fabsf(q);return E+tangent*(ca*q)+inside*(sa*arc);};
            auto width=[&](float q){float r=q<0?mix(33.f,43.f,powf(sat(-q/upper),1.3f)):mix(33.f,25.f,sat(q/lower));return r+2.4f*bell((q-lower*.24f)/60)-1.5f*bell(q/36);};
            constexpr float TOP=-62;
            g.tube(20,26,[&](float t){float q=mix(-upper,TOP+8,t);return four(axis(q),width(q)*w/.96f);},Paint(face.complexion,SKIN,.5f));
            g.tube(46,30,[&](float t){float q=mix(TOP,lower*.90f,t);
                // Kid leather rucks at the wrist and in the bend.
                float ruck=1.5f*sinf(q*.30f)*bell((q-lower*.70f)/38)+1.2f*sinf(q*.26f+1)*bell((q-6)/30);
                return four(axis(q),width(q)*w/.96f+2.4f+ruck);},kid);
            g.tube(40,8,[&](float u){float a=u*tau;V n1=unit(cross(up,Z+X*.1f)),n2=cross(up,n1);float r=width(TOP)*w/.96f+2.6f;return four(axis(TOP)+(n1*sinf(a)+n2*cosf(a))*r,2.6f);},kid.tint(1.03f));
            size_t from=g.v.size();
            Hand(g,pose,face,w,i).build();
            for(size_t j=from;j<g.v.size();j++){auto& v=g.v[j];v.c=four(kid.c,1);v.p.w=VELVET;v.n.w=kid.rough;v.uv=Q{v.p.x+v.p.z,v.p.y,2,0};}
            // A short cape sleeve closes the shoulder.
            if(!cape){Scope cap(g,Frame::look(A,up,chest.y));g.patch(40,10,[&](float u,float t){float a=u*tau,b1=(1-t)*pi*.5f;return Vertex(V{42*cosf(b1)*sinf(a),42*cosf(b1)*cosf(a),4-26*sinf(b1)},Paint(face.complexion,SKIN,.5f));},true,-1);}
            else{const Paint& satin=*cape;Scope cap(g,Frame::look(A,up,chest.y));
            g.patch(48,10,[&](float u,float t){float a=u*tau,r=mix(45.f,55.f,powf(t,.7f))+1.8f*sinf(a*9)*t;return Vertex(V{r*sinf(a),r*cosf(a),mix(-26.f,46.f,t)},satin.tint(1.03f),Q{u*330,t*70,2,0});},true,-1);
            g.patch(48,8,[&](float u,float t){float a=u*tau,b1=(1-t)*pi*.5f;return Vertex(V{45*cosf(b1)*sinf(a),45*cosf(b1)*cosf(a),-26-20*sinf(b1)},satin.tint(1.03f),Q{u*330,t*40,2,0});},true,-1);}
        }
        costumeSleeve=0;
    }
    // The skirt stands out over three layers of net and swings after the hips.
    void bell_(float waist,const Paint& satin,const Paint& net){
        V hip=b[HIPS].o,flat=unit(V{b[HIPS].z.x,0,b[HIPS].z.z},Z),right=cross(Y,flat);
        float hem=now.ground+KNEE_HEM;
        auto surface=[&](float a,float v,float d,float lift=0){
            V top=trunk(a,waist,0,3);
            float y=mix(top.y,hem+lift,v);
            float r=132+92*ss(0,.30f,v)+150*powf(v,1.15f);
            float gore=sinf(a*9+.6f*sinf(a*2)),fine=sinf(a*18+1.3f);
            r+=ss(.04f,1,v)*(15*gore+4*fine)*(.4f+.6f*v)+d;
            y-=ss(.5f,1,v)*5*gore;
            V swing=now.sway*(v*v*.55f);
            V p=V{hip.x,y,hip.z}+swing+(right*sinf(a)+flat*cosf(a))*(r*k)+Y*(.09f*dot(swing,right*sinf(a)+flat*cosf(a))*v);
            return mix(top,p,ss(0,.10f,v));
        };
        g.patch(200,52,[&](float u,float v){float a=u*tau;return Vertex(surface(a,v,0),satin,Q{u*2000,v*480,2,0});},true,-1);
        g.patch(200,14,[&](float u,float v){float a=u*tau;return Vertex(surface(a,mix(.60f,1.f,v),-7),satin.tint(.5f),Q{u*2000,v*200,2,0});},true,1);
        g.tube(200,6,[&](float u){return four(surface(u*tau,1,0),2.6f);},satin.tint(.86f));
        for(int j=0;j<3;j++)for(int side:{-1,1})g.patch(300,7,[&,j](float u,float v){
            float a=u*tau,wave=sinf(a*(34+j*5)+j);
            return Vertex(surface(a,mix(.70f,1.f,v),-24-26.f*j+(9+3*j)*wave*v,-16.f-7*j),net.tint(.98f-.10f*j-.12f*(.5f-.5f*wave)),Q{u*900,v*150,0,0});
        },true,float(side));
    }
    void legs(){
        // Sheer stockings and court shoes with a satin bow.
        Paint nylon(V{.80f,.545f,.43f},VELVET,.46f),shoe(fit_.second,VELVET,.32f);
        for(int i=0;i<2;i++){
            int h=i?THIGH_R:THIGH_L;V H=b[h].o,K=b[h+1].o,F=b[h+2].o;
            V up=unit(K-H),low=unit(F-K),front=unit(b[h+1].z-low*dot(b[h+1].z,low),Z);
            float l=len(F-K);
            auto at=[&](float q){V p=q<0?K+up*q:K+low*q;float bend=bell(q/46);return p-front*(bend*6*(1-dot(up,low)))-front*(9*bell((q-l*.30f)/(l*.22f)));};
            auto wide=[&](float q){return q<0?mix(43.f,58.f,sat(-q/200)):mix(42.f,24.5f,ss(0,l*.92f,q))+9.5f*bell((q-l*.29f)/(l*.20f));};
            g.tube(44,24,[&](float t){float q=mix(-200.f,l-6,t);return four(at(q),wide(q)*k);},nylon);
            Scope foot(g,b[h+2]);
            float s=ankleHeight(who)/78.1f;Scope size(g,Frame{{},X*s,Y*s,Z*s});
            // The instep.
            g.curve({Q{0,14,-2,25},Q{0,-14,4,27},Q{0,-38,34,29},Q{0,-54,82,27},Q{0,-60,122,17}},nylon,22,20,Z,1.f);
            g.oval({0,-52,-14},{27,29,30},nylon,22,14);
            auto rim=[&](float a){float c=cosf(a);return c>0?mix(-48.f,-30.f,ss(.74f,.98f,c)):mix(-48.f,-24.f,ss(-.5f,-.95f,c));};
            auto last=[&](float a,float t){
                float c=cosf(a),sn=sinf(a),y=mix(-77.f,rim(a),t),in=ss(.35f,1,t);
                float z=38+(c>0?112:78)*c,x=sn*(37+7*bell((z-96)/44)-5*bell((z-20)/36)+6*c*c);
                // The toe closes over the foot, the topline opens in front of the instep.
                float shut=ss(.60f,.97f,c);
                z-=shut*in*46;x*=1-.10f*in;x+=sn*4*sinf(pi*t);z+=c*5*sinf(pi*t);y+=shut*in*4;
                return V{x,y,z};
            };
            g.patch(64,14,[&](float u,float t){return Vertex(last(u*tau,t),shoe,Q{u*560,t*50,2,0});},true);
            g.patch(64,3,[&](float u,float t){return Vertex(mix(V{0,-77.6f,38},last(u*tau,0),t),Paint(0x2b211e));},true,-1);
            g.tube(64,6,[&](float u){return four(last(u*tau,1),2.0f);},shoe.tint(.8f));
            g.patch(16,8,[&](float u,float t){float x=(u-.5f)*62;return Vertex(V{x*(1-.06f*t),-35+9*cosf(x*.045f)-3*t,mix(82.f,128.f,t)-.007f*x*x},shoe,Q{x,t*46,2,0});});
            Scope bow(g,Frame{{0,-26,92}}.turn(X,.55f));
            for(int d:{-1,1})g.oval({d*11.f,2,0},{11,7,6},shoe.tint(1.12f),14,10);
            g.oval({0,2,2},{4.4f,5.4f,6},shoe,12,8);
        }
    }
    // Her own chignon, teased and lacquered for height, with an Alice band and pearl drops.
    void bouffant(size_t a,size_t z){
        float inv=1/dot(head.x,head.x);
        for(size_t i=a;i<z;i++){
            auto& v=g.v[i];if(int(v.p.w)!=HAIR)continue;
            V q=head.local(v.p.xyz)*inv,c{0,20,-14},d=q-c;
            float high=ss(24,96,q.y),back=ss(28,-46,q.z),face_=ss(44,84,q.z)*ss(96,62,q.y);
            float grow=(.12f*high*(1-.5f*ss(40,96,q.z))+.07f*back*ss(-64,8,q.y))*(1-face_);
            v.p.xyz=head.at(c+d*(1+grow));
        }
        // The band runs over the crown from ear to ear: its own frame has Y out of the face and Z up.
        const Frame arc=head*Frame{{0,16,24},{-1,0,0},{0,0,1},{0,1,0}};const Snug fits=snug(a,z,arc,10,132);
        Scope s(g,head);
        V loose{pose.lagX*.4f,0,pose.lagY*.3f};
        Paint band(fit_.second,VELVET,.36f);
        if(fit_.lid!=Lid::VEIL)g.patch(70,8,[&](float u,float t){
            float an=mix(-1.70f,1.70f,u),w1=(t-.5f)*19,r=fits.at(-an)+1.4f;
            V o{sinf(an),cosf(an),0},p=V{0,16,24}+o*r;
            return Vertex(p+Z*w1+o*(2.6f*sinf(pi*t)),band,Q{u*380,t*19,2,0});
        },false,1);
        for(int e:{-1,1}){V p{e*87.f,-31,-4};g.oval(p,{5.5f,5.5f,5.5f},Paint(fit_.trim,BRASS,.3f),14,10);g.oval(p-Y*13+loose*.2f,{7.4f,8.6f,7.4f},Paint(0xf6efe4,GLAZE,.2f),18,12);}
    }

    // ------------------------------------------------------------ a 1962 suit: narrow lapels, one button, white cuffs
    void suit(){
        size_t below=g.v.size();
        Paint coat=outer,shirt=tee,satin(0x17151b,VELVET,.32f),face_=fit_.tuxedo?satin:coat.tint(1.10f);
        lowerBody();shine(below);seat(below);
        g.patch(98,44,[&](float u,float t){float a=(u-.5f)*tau;return Vertex(trunk(a,mix(.10f,1.f,t),0,-1),shirt,Q{a*128,t*380,0,0});},true);
        g.tube(50,6,[&](float t){return four(trunk(0,mix(.30f,.95f,t),0,1.6f),1.2f);},shirt.tint(.86f));
        if(!fit_.tuxedo){
            // A knitted waistcoat under it.
            Paint knit(fit_.second,KNIT,.8f);
            auto vee=[&](float a){return mix(.64f,.985f,ss(.0f,.60f,fabsf(a)));};
            g.patch(110,44,[&](float u,float t){float a=(u-.5f)*tau;return Vertex(trunk(a,mix(.06f,vee(a),t),0,4),knit,Q{a*128,t*300,0,0});},true);
            g.tube(120,8,[&](float u){float a=(u-.5f)*2.8f;return four(trunk(a,vee(a),0,4.4f),3.2f);},knit.tint(.84f));
        }else for(int j=0;j<3;j++)g.oval(trunk(0,.52f+j*.13f,0,3),{4.6f,4.6f,3.4f},Paint(0x17151b,ENAMEL,.25f),14,10);
        // Turned-down collar.
        g.patch(80,6,[&](float u,float t){float a=mix(.16f,tau-.16f,u);V p=trunk(a,.99f,0,0)+chest.y*(26*sinf(pi*.5f*t))-chest.dir({sinf(a),0,cosf(a)})*(5.f*t);return Vertex(p,shirt,Q{u*400,t*25,0,0});},false);
        for(int s:{-1,1})g.patch(30,8,[&](float u,float t){
            // from the point beside the knot round to the back of the neck
            float a=s*mix(.17f,2.9f,u),long_=mix(38.f,20.f,ss(0,.30f,u));
            V o=chest.dir({sinf(a),0,cosf(a)});
            V p=trunk(a,.99f,0,0)+chest.y*(26-long_*t)+o*(-4+13*t+3*sinf(pi*t));
            return Vertex(p,shirt.tint(1.03f),Q{u*200,t*40,0,0});
        },false,float(-s));
        {   // the bow tie
            V p=trunk(0,.965f,0,11);Scope at(g,Frame::look(p,chest.z+chest.y*.12f,chest.y));
            Paint tie(fit_.tuxedo?rgb(0x17151b):fit_.trim,VELVET,.42f);
            for(int s:{-1,1})g.patch(14,16,[&](float u,float t){float a=t*tau,r=.34f+.66f*ss(0,.75f,u);
                float spot=fit_.tuxedo?0:ss(.55f,.8f,sinf(u*17)*sinf(a*4+1));
                return Vertex(V{s*(6+42*u),18*r*sinf(a),6.5f*r*cosf(a)+3+2*sinf(u*8)},Paint(mix(tie.c,V{.93f,.88f,.76f},spot),VELVET,.42f),Q{u*40,t*60,2,0});},true,float(-s));
            g.oval({0,0,7},{9,10,7.5f},tie.tint(1.12f),18,12);
        }
        constexpr float BUTTON=.36f;const float HEM=fit_.hem;
        auto open=[&](float t){return t>BUTTON?mix(-.045f,.60f,ss(BUTTON,.95f,t)):-.045f+.34f*powf(sat((BUTTON-t)/(BUTTON-HEM)),1.7f);};
        auto body=[&](float a,float t,float d){
            float under=std::max(0.f,-t/.52f);
            V p=trunk(a,std::max(t,0.f),1,3+d);
            if(under>0){
                V leg=unit(b[KNEE_L].o-b[THIGH_L].o)+unit(b[KNEE_R].o-b[THIGH_R].o);
                V down=unit(mix(-b[HIPS].y,unit(leg),.25f));
                p+=(down*250+b[HIPS].dir({30*sinf(a),0,30*cosf(a)})+now.sway*.35f)*under;
            }
            return p;
        };
        auto edge=[&](int s,float t){return s>0?open(t):tau-open(t);};
        g.patch(124,96,[&](float u,float v){
            float t=mix(HEM,1.f,v),e=open(t);float a=mix(e,tau-e,u);
            V c=coat.c;
            if(!fit_.tuxedo){ // herringbone, with a faint overcheck
                float x=a*128,y=t*480;c*=1+.05f*sinf(x*.55f+3*asinf(sinf(y*.20f)))+.16f*std::max(bell((fmodf(x+4096,58.f)-29)/3.4f),bell((fmodf(y+4096,64.f)-32)/3.2f));
            }
            return Vertex(body(a,t,0),Paint(c,JERSEY,.84f),Q{a*150,t*480,0,0});
        });
        g.patch(80,12,[&](float u,float v){float t=mix(HEM,.10f,v),e=open(t)+.01f;float a=mix(e,tau-e,u);return Vertex(body(a,t,-4),coat.tint(.4f),Q{a*150,t*480,0,0});},false,-1);
        for(int s:{-1,1})g.tube(90,6,[&](float v){float t=mix(HEM,.96f,v);return four(body(edge(s,t),t,.4f),2.2f);},coat.tint(.8f));
        g.tube(80,6,[&](float u){float e=open(HEM);return four(body(mix(e,tau-e,u),HEM,0),2.4f);},coat.tint(.8f));
        for(int s:{-1,1}){
            auto lapel=[&](float u,float t){
                float v=mix(BUTTON+.02f,.965f,t);
                float notch=1-(fit_.tuxedo?0.f:.55f)*ss(.72f,.76f,t)*(1-ss(.78f,.96f,t)*.6f);
                float wide=(.07f+.21f*ss(0,.62f,t))*notch;
                return trunk(s*(open(v)-.02f+u*wide),v,1,6+6*sinf(pi*fminf(1,u*1.2f))+2*(1-u));
            };
            g.patch(14,50,[&](float u,float t){return Vertex(lapel(u,t),face_,Q{u*50,t*250,fit_.tuxedo?2.f:0.f,0});},false,float(s));
            g.tube(50,6,[&](float t){return four(lapel(1,t),1.6f);},face_.tint(.72f));
            // Hip pocket flaps.
            auto flap=[&](float u,float t){return body(s*(.62f+.52f*u),.075f-.075f*t,7+2*sinf(pi*t));};
            g.patch(16,5,[&](float u,float t){return Vertex(flap(u,t),coat.tint(1.06f),Q{u*70,t*36,0,0});},false,float(-s));
            g.tube(16,6,[&](float u){return four(flap(u,1),1.5f);},coat.tint(.7f));
        }
        g.tube(70,12,[&](float u){float a=mix(.66f,tau-.66f,u);return four(trunk(a,.985f,1,3)+chest.y*4,.4f+10*root(sat(fminf(u,1-u)*9)));},face_,chest.y,1.4f);
        g.oval(body(-.02f,BUTTON-.012f,5),{7.5f,7.5f,4.5f},Paint(fit_.tuxedo?0x17151b:0x3a2a22,ENAMEL,.3f),18,10);
        {   // pocket square: three points
            V p=trunk(open(.80f)+.38f,.77f,1,9);Scope at(g,Frame::look(p,chest.dir({sinf(.9f),0,cosf(.9f)}),chest.y));
            for(int j=-1;j<=1;j++)g.patch(6,6,[&](float u,float t){return Vertex(V{j*13.f+(u-.5f)*22*(1-t),t*(24-5.f*abs(j)),2+2*sinf(pi*t)+j*.8f},Paint(fit_.trim*1.1f,VELVET,.45f),Q{u*20,t*20,2,0});});
            g.tube(10,6,[&](float u){return four(V{(u-.5f)*66,-1,1},2.4f);},coat.tint(.75f));
        }
        neck();
        costumeSleeve=.89f;
        for(int i=0;i<2;i++){
            int arm=i?UPPER_R:UPPER_L;
            limb(b[arm].o,b[arm+1].o,b[arm+2].o,i?-1:1,true);
            Hand(g,pose,face,w,i).build(&fit);
            V wr=b[arm+2].o,elbow=b[arm+1].o,fore=unit(wr-elbow);
            float big=elder?1.22f:1;
            Scope cuff(g,Frame::look(mix(elbow,wr,.88f),fore,b[arm+2].y));
            g.patch(48,6,[&](float u,float t){float a=u*tau;return Vertex(V{33.5f*big*sinf(a),28.5f*big*cosf(a),-10+30*t},shirt,Q{u*200,t*32,0,0});},true,-1);
            g.tube(48,6,[&](float u){float a=u*tau;return four(V{33.5f*big*sinf(a),28.5f*big*cosf(a),20},1.5f);},shirt);
        }
        costumeSleeve=0;
    }

    // ------------------------------------------------------------ the stagehand
    void crew(){
        lowerBody();neck();tops();
        for(int i=0;i<2;i++){int arm=i?UPPER_R:UPPER_L;limb(b[arm].o,b[arm+1].o,b[arm+2].o,i?-1:1,true);Hand(g,pose,face,w,i).build(&fit);}
    }
    void headset(){
        Scope s(g,head);
        Paint steel(0xb9b4aa,STEEL,.3f),shell(0x2b2a30,ENAMEL,.35f),pad(0x5a3a30,VELVET,.7f);
        g.patch(50,5,[&](float u,float t){float a=mix(-1.5f,1.5f,u);V p{104*sinf(a),8+118*cosf(a),-10+(t-.5f)*17};return Vertex(p,steel,Q{u*300,t*17,0,0});},false,-1);
        g.patch(50,5,[&](float u,float t){float a=mix(-1.5f,1.5f,u);V p{102*sinf(a),8+116*cosf(a),-10+(t-.5f)*17};return Vertex(p,steel.tint(.6f),Q{u*300,t*17,0,0});},false,1);
        for(int e:{-1,1}){
            g.oval({e*97.f,-2,-10},{12,38,34},pad,28,16);g.oval({e*107.f,-2,-10},{13,34,30},shell,28,16);g.oval({e*118.f,-2,-10},{5,13,12},Paint(fit_.trim,ENAMEL,.3f),18,10);
            g.rod({e*104.f,30,-10},{e*105.f,-4,-10},4,steel,10);
        }
        // A boom to the corner of the mouth.
        g.curve({Q{-108,-18,-2,3},Q{-104,-48,40,2.6f},Q{-74,-66,78,2.6f},Q{-46,-68,98,3}},steel,22,8);
        g.oval({-44,-67,99},{9,8,8},Paint(0x1b1a1e,CLOTH,.9f),16,12);
    }

    // ------------------------------------------------------------ spectacles
    void spectacles(){
        Scope s(g,head);
        const bool brow=fit_.specs==Specs::BROWLINE,dark=fit_.specs==Specs::SHADES,half=fit_.specs==Specs::HALFMOON;
        Paint metal(half?0xc9a24f:0xbfb9ac,BRASS,.24f),horn(dark?0x121114:0x33201a,ENAMEL,.22f);
        const float ex=face.eyeX,z0=face.plane(0,3)+4,drop=half?-17:dark?-3:-3,rx=dark?27:24.5f,ry=half?13:dark?21:20;
        for(int e:{-1,1}){
            auto ring=[&](float a,float grow=0){
                float c=cosf(a),n=sinf(a);
                float x=(rx+grow)*copysignf(powf(fabsf(c),.80f),c),y=(ry+grow)*copysignf(powf(fabsf(n),.80f),n);
                if(half)y=fminf(y,3.f);
                if(brow&&n>0)y+=2.2f*c;
                float px=e*ex+e*x;
                return V{px,drop+y,z0-.0026f*px*px};
            };
            g.tube(60,8,[&](float u){return four(ring(u*tau),dark?4.2f:1.9f);},dark?horn:metal);
            if(brow)g.tube(40,12,[&](float u){float a=mix(-.10f,pi+.10f,u);V p=ring(a,1.6f);float t=sinf(pi*sat(u*.94f+.03f));return four(p+Z*1.2f,2.0f+3.4f*powf(t,.5f)+1.6f*ss(.35f,0,u));},horn);
            if(dark)g.patch(26,10,[&](float u,float t){V p=ring(u*tau,-1),c{e*ex,drop,p.z};V q=mix(c,p,t);q.z=z0-.0026f*q.x*q.x+2*(1-t*t);return Vertex(q,Paint(0x0c0c10,ENAMEL,.12f));},true);
            // Hinges and temples, back over the ears.
            V h=ring(brow?.45f:.25f,2);
            g.curve({four(h,brow||dark?4.f:2.f),Q{e*(face.width(8)+5),h.y+1,h.z-34,brow||dark?3.2f:1.7f},Q{e*(face.width(6)+5),h.y-1,0,brow||dark?2.8f:1.6f},Q{e*(face.width(2)+2),-13,-26,2}},brow||dark?horn:metal,26,8);
        }
        g.curve({Q{-ex+rx-1,drop+5,z0-.4f,dark?3.6f:2},Q{0,drop+11,z0+3.4f,dark?3.8f:2.1f},Q{ex-rx+1,drop+5,z0-.4f,dark?3.6f:2}},dark?horn:metal,16,8);
    }
