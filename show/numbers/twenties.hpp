// The wardrobe of No. 16: an evening at home in 1926, and the pictures on its wall. Part of struct Wear.

    // ------------------------------------------------------------ a dance dress: straight to a dropped waist, beaded, fringed
    void flapper(){
        Paint silk(fit_.cloth,VELVET,.46f),bead(fit_.trim,BRASS,.30f),sash(fit_.second,VELVET,.40f),skin(face.complexion,SKIN,.5f);
        constexpr float DROP=.055f;
        // It hides the waist: silk falls straight from the bust to the hips.
        auto line=[&](float a,float t,float d=0){return trunk(a,t,0,5+12*bell((t-.36f)/.17f)+5*ss(.30f,.05f,t)+d);};
        auto top=[&](float a){return .985f-.17f*bell(a/.40f)-.05f*ss(1.9f,pi,fabsf(a));};
        g.patch(96,22,[&](float u,float t){float a=(u-.5f)*tau;return Vertex(trunk(a,mix(.70f,.995f,t),0,1.6f),skin);},true);
        g.patch(120,56,[&](float u,float t){float a=(u-.5f)*tau;return Vertex(line(a,mix(DROP-.05f,top(a),t)),silk,Q{a*128,t*400,2,0});},true);
        g.tube(120,7,[&](float u){float a=(u-.5f)*tau;return four(line(a,top(a),.6f),2.7f);},bead);
        // Rows of beads in zigzags, closer together towards the hips.
        for(int j=0;j<7;j++)for(int k:{0,1})g.tube(240,5,[&](float u){
            float a=(u-.5f)*tau,t=DROP+.05f+.105f*j+.012f*k+.034f*asinf(sinf(a*7+j*pi))*.64f;
            return four(line(a,std::min(t,top(a)-.012f),.8f),k?1.25f:2.0f);},k?Paint(fit_.second,BRASS,.34f):bead);
        // The skirt: a slip under three tiers of silk fringe that swing after her.
        V hip=b[HIPS].o;const float hem=now.ground+KNEE_HEM+6;
        auto slip=[&](float a,float v,float d){
            V p=line(a,DROP-.05f);V out=unit(V{p.x-hip.x,0,p.z-hip.z},Z);
            return V{p.x,mix(p.y,hem,v),p.z}+out*(d+20*v)+now.sway*(v*v*.60f);
        };
        g.patch(110,18,[&](float u,float v){float a=(u-.5f)*tau;return Vertex(slip(a,v*.93f,0),silk.tint(.80f),Q{u*900,v*400,2,0});},true,-1);
        g.patch(110,4,[&](float u,float v){float a=(u-.5f)*tau;return Vertex(slip(a,mix(.7f,.93f,v),-6),silk.tint(.4f),Q{u*900,v*400,2,0});},true,1);
        for(int j=0;j<3;j++){
            const float v0=.02f+.31f*j,l=.40f;
            g.tube(110,6,[&](float u){return four(slip((u-.5f)*tau,v0,4),3.0f);},bead);
            for(int i=0;i<150;i++){
                float a=(i/150.f-.5f)*tau,odd=i&1?1.f:0.f,r=.5f+.5f*sinf(i*12.9898f+j*7.f);
                g.tube(6,4,[&](float u){float v=v0+l*u*(.95f+.05f*r);return four(slip(a+.016f*sinf(i*2.3f)*u,std::min(v,1.02f),6+3*odd+5*u),3.4f-.7f*u);},
                    Paint((i%5==0?fit_.trim:fit_.cloth)*(.84f+.22f*r),VELVET,.40f));
            }
        }
        g.patch(98,8,[&](float u,float t){float a=u*tau;return Vertex(line(a,DROP-.045f+.075f*t,3+2.6f*sinf(pi*t)+sinf(11*t)),sash,Q{u*800,t*36,2,0});},true);
        {   // a flat bow on her left hip, its ends as long as the skirt
            V p=line(.72f,DROP,10);Scope at(g,Frame::look(p,chest.dir({sinf(.72f),0,cosf(.72f)}),chest.y));
            for(int s:{-1,1}){
                g.curve({Q{0,0,2,6},Q{s*30.f,17,10,17},Q{s*56.f,8,8,20},Q{s*34.f,-12,5,14},Q{0,0,2,6}},sash,22,12,Z,.36f);
                g.curve({Q{0,0,2,7},Q{s*10.f,-60,9,15},Q{s*20.f,-150,12+now.sway.z*.12f,19},Q{s*25.f,-226,13+now.sway.z*.18f,18}},sash.tint(.92f),22,12,Z,.18f);
            }
            g.oval({0,0,10},{11,11,8},bead,18,12);
        }
        legs();
        // Two ropes of pearls, one of them to the waist.
        for(int k:{0,1}){int n=k?86:58;float deep=k?.50f:.30f,open=k?.40f:.32f;
            for(int i=0;i<=n;i++){float u=i/float(n),a=mix(open,-open,u)*(1-.35f*sinf(pi*u)),t=.992f-deep*powf(sinf(pi*u),.62f);
                V p=line(a,std::min(t,top(a)+.2f),t>top(a)?-1.f:3.f)+V{pose.lagX*.35f*sinf(pi*u),0,3};g.oval(p,{5.2f,5.2f,5.2f},Paint(0xf6efe4,GLAZE,.22f),12,8);}}
        evening(Paint(fit_.second,VELVET,.5f),nullptr);
        neck();
    }

    // ------------------------------------------------------------ a child's sailor suit
    void middy(){
        lowerBody();
        Paint drill=tee,navy(fit_.second,JERSEY,.84f),tape(0xf4eee0,CLOTH,.6f),silk(fit_.trim,VELVET,.42f);
        auto blouse=[&](float a,float t,float d=0){return trunk(a,t,0,7+9*bell((t-.08f)/.09f)+d);};
        g.patch(98,54,[&](float u,float t){float a=(u-.5f)*tau;return Vertex(blouse(a,mix(-.02f,.985f,t)),drill,Q{a*128,t*441,0,0});},true);
        g.tube(88,7,[&](float u){return four(blouse((u-.5f)*tau,-.015f),2.6f);},drill.tint(.86f));
        // The collar: a V in front, a square behind, three white tapes.
        auto front=[&](float a){return mix(.66f,.985f,ss(.03f,.62f,fabsf(a)));};
        auto low=[&](float a){float s=fabsf(a);return s<1.45f?mix(.585f,.86f,ss(.0f,1.25f,s)):mix(.86f,.60f,ss(1.45f,2.05f,s));};
        auto cape=[&](float a,float v,float d){return trunk(a,mix(front(a),low(a),v),0,12+4*sinf(pi*v)+d+(fabsf(a)>1.45f?8*v:0));};
        g.patch(150,14,[&](float u,float v){float a=(u-.5f)*tau;return Vertex(cape(a,v,0),navy,Q{a*128,v*150,0,0});},true,-1);
        for(float v:{.985f,.86f,.76f})g.tube(170,5,[&](float u){return four(cape((u-.5f)*tau,v,.9f),v>.95f?2.2f:1.9f);},tape);
        g.patch(20,10,[&](float u,float t){float a=(u-.5f)*1.1f;return Vertex(trunk(a,mix(.70f,.985f,t),0,8.5f),Paint((int(t*9)&1)?rgb(0xf4eee0):fit_.second,JERSEY,.84f),Q{a*128,t*120,0,0});});
        {   // a silk neckerchief, tied where the V closes
            V p=trunk(0,.665f,0,22);Scope at(g,Frame::look(p,chest.z,chest.y));
            for(int s:{-1,1}){g.curve({Q{s*30.f,62,-8,9},Q{s*16.f,30,-2,12},Q{0,2,2,9}},silk,16,12,Z,.5f);
                g.curve({Q{0,0,2,9},Q{s*16.f,-34,6,17},Q{s*30.f,-82,5+now.sway.z*.1f,20}},silk.tint(.93f),16,12,Z,.26f);}
            g.oval({0,0,6},{13,12,9},silk.tint(1.08f),16,10);
        }
        neck();
        for(int i=0;i<2;i++){
            int arm=i?UPPER_R:UPPER_L;limb(b[arm].o,b[arm+1].o,b[arm+2].o,i?-1:1,true);Hand(g,pose,face,w,i).build(&fit);
        }
    }

    // ------------------------------------------------------------ on the head
    // How far out the hair reaches round a band lying in the plane of `f`, `half` wide: the hair is pressed flat under it.
    struct Snug {
        static constexpr int N=72;float r[N];
        float at(float an)const{float u=an/tau*N+2*N;int i=int(floorf(u));u-=i;return mix(r[i%N],r[(i+1)%N],u);}
    };
    Snug snug(size_t a,size_t z,Frame f,float half,float most){
        float inv=1/dot(f.x,f.x);vector<float> bin[Snug::N];Snug s;
        for(size_t i=a;i<z;i++){auto& v=g.v[i];int kind=int(v.p.w);if(kind!=HAIR&&kind!=SKIN)continue;V q=f.local(v.p.xyz)*inv;if(fabsf(q.y)>half)continue;
            bin[int(floorf(atan2f(q.x,q.z)/tau*Snug::N+Snug::N+.5f))%Snug::N].push_back(hypotf(q.x,q.z));}
        for(int i=0;i<Snug::N;i++){auto& b=bin[i];if(b.empty()){s.r[i]=0;continue;}size_t k=size_t(b.size()*.90f);std::nth_element(b.begin(),b.begin()+k,b.end());s.r[i]=fminf(b[k],most);}
        // A band is pulled straight across every hollow.
        float hull[Snug::N];
        for(int i=0;i<Snug::N;i++){hull[i]=s.r[i];for(int m=1;m<18;m++)for(int n=1;n<18;n++){
            float p=s.r[(i+Snug::N-m)%Snug::N],q=s.r[(i+n)%Snug::N],al=m*tau/Snug::N,be=n*tau/Snug::N;if(al+be>2.9f||p<=0||q<=0)continue;
            hull[i]=fmaxf(hull[i],p*q*sinf(al+be)/(p*sinf(al)+q*sinf(be)));}}
        for(int round=0;round<4;round++){float w[Snug::N];for(int i=0;i<Snug::N;i++)w[i]=.5f*hull[i]+.25f*(hull[(i+1)%Snug::N]+hull[(i+Snug::N-1)%Snug::N]);std::copy(w,w+Snug::N,hull);}
        std::copy(hull,hull+Snug::N,s.r);
        for(size_t i=a;i<z;i++){auto& v=g.v[i];if(int(v.p.w)!=HAIR)continue;V q=f.local(v.p.xyz)*inv;
            float in=bell(q.y/(half*2)),r=hypotf(q.x,q.z),top=s.at(atan2f(q.x,q.z))-1.5f;if(r>top&&in>.02f){float k=mix(1.f,top/r,in);q.x*=k;q.z*=k;v.p.xyz=f.at(q);}}
        return s;
    }
    void lids(size_t a,size_t z){
        auto hair=[&](auto f){float inv=1/dot(head.x,head.x);for(size_t i=a;i<z;i++){auto& v=g.v[i];if(int(v.p.w)!=HAIR)continue;V q=head.local(v.p.xyz)*inv;f(q);v.p.xyz=head.at(q);}};
        if(fit_.lid==Lid::TOPPER){
            Frame worn=head*Frame{{0,66,-13}}.turn(X,-.07f).turn(Z,.05f);tuck(a,z,worn);
            Scope s(g,worn);
            Paint plush(0x17161a,VELVET,.30f),band(0x0c0b0d,VELVET,.5f),line_(0x6b1f22,VELVET,.5f);
            auto wall=[&](float an,float t){float r=1-.055f*sinf(pi*fminf(1,t*1.05f))+.03f*t;return V{105*r*sinf(an),t*158,117*r*cosf(an)};};
            g.patch(72,26,[&](float u,float t){V p=wall(u*tau,t);return Vertex(p,plush,Q{u*690,t*190,2,0});},true);
            g.patch(72,8,[&](float u,float t){V p=wall(u*tau,1);float k=1-t;return Vertex(V{p.x*k,158+3*sinf(pi*.5f*t),p.z*k},plush,Q{p.x*k,p.z*k,2,0});},true);
            g.tube(72,7,[&](float u){return four(wall(u*tau,1)+Y*.5f,2.6f);},plush);
            g.patch(72,4,[&](float u,float t){V p=wall(u*tau,.02f+.20f*t);V o=unit(V{p.x,0,p.z});return Vertex(p+o*2.2f,band,Q{u*690,t*30,2,0});},true);
            auto brim=[&](float an,float r){float side=sq(sinf(an)),wd=1+.34f*r;return V{105*wd*sinf(an),r*r*(5+24*side)-5*r*(1-side),117*wd*cosf(an)};};
            for(int f:{1,-1})g.patch(80,9,[&](float u,float t){return Vertex(brim(u*tau,t)+Y*(f*1.6f),plush.tint(f>0?1.f:.7f),Q{u*760,t*40,2,0});},true,float(-f));
            g.tube(80,8,[&](float u){return four(brim(u*tau,1),3.0f);},plush);
        }else if(fit_.lid==Lid::SAILOR){
            // A round cap on the crown, between her two buns, with a ribbon behind.
            Scope s(g,head*Frame{{0,104,6}}.turn(X,.16f).turn(Z,-.06f));
            Paint duck(0xf6f1e4,CLOTH,.7f),navy(fit_.second,VELVET,.6f);
            g.patch(64,16,[&](float u,float t){float an=u*tau,q=t*pi*.5f;float r=mix(66.f,88.f,sinf(fminf(1,t*2.6f)*pi*.5f))*(t<.38f?1:cosf((t-.38f)/.62f*pi*.5f)*.98f+.02f);
                float y=t<.38f?t/.38f*30:30+12*sinf((t-.38f)/.62f*pi*.5f);(void)q;return Vertex(V{r*sinf(an),y,r*cosf(an)},duck.tint(1+.05f*sinf(an*16)*ss(.35f,.6f,t)),Q{u*400,t*90,0,0});},true);
            g.patch(64,6,[&](float u,float t){float an=u*tau;return Vertex(V{(66.5f+sinf(pi*t))*sinf(an),-12+22*t,(66.5f+sinf(pi*t))*cosf(an)},navy,Q{u*400,t*22,2,0});},true);
            g.tube(60,6,[&](float u){float an=u*tau;return four(V{88*sinf(an),29,88*cosf(an)},2.4f);},Paint(0xf6f1e4,CLOTH,.6f));
            for(int e:{-1,1})g.curve({Q{e*8.f,0,-66,8},Q{e*18.f,-26,-84,10},Q{e*26.f,-74+pose.lagX*.3f,-88,11}},navy,16,10,Z,.2f);
        }else{
            const bool veil=fit_.lid==Lid::VEIL;
            // A band low over the brow. Hair lies flat beneath it.
            const float tip=-.10f;
            Frame f=head*Frame{{0,57,-11}}.turn(X,tip);
            const Snug fits=snug(a,z,f,13,108);
            Scope s(g,f);
            Paint band(veil?rgb(0xf6f1e4):fit_.second,VELVET,.40f),gem(fit_.trim,BRASS,.26f);
            auto ring=[&](float an,float y){float r=fits.at(an)+1.6f;return V{r*sinf(an),y,r*cosf(an)};};
            g.patch(90,8,[&](float u,float t){float an=u*tau;V p=ring(an,(t-.5f)*24),o=unit(V{p.x,0,p.z});return Vertex(p+o*(2.4f*sinf(pi*t)),band,Q{u*700,t*24,2,0});},true);
            for(float y:{-12.f,12.f})g.tube(90,6,[&](float u){return four(ring(u*tau,y),2.1f);},gem);
            if(veil){
                // Small white flowers, and tulle to her waist behind.
                Dice d{31};d();
                for(int i=0;i<20;i++){float an=mix(-2.0f,2.0f,i/19.f);V p=ring(an,3+5*d());for(int k=0;k<6;k++){float q=k*tau/6+d();V o=unit(V{p.x,0,p.z}),r=cross(Y,o);g.oval(p+o*5+(r*cosf(q)+Y*sinf(q))*8,{6,6,4},Paint(rgb(0xfbf6ea)*(.88f+.14f*d()),VELVET,.6f),8,6);}g.oval(p+unit(V{p.x,0,p.z})*9,{4,4,4},Paint(0xe9c65c,MATTE,.6f),8,6);}
                for(int side:{-1,1})g.patch(80,40,[&](float u,float v){
                    float an=mix(1.62f,tau-1.62f,u),fold=sinf(an*19)*(.25f+.75f*v);
                    float r=mix(1.02f,1.42f,ss(0,.55f,v))+.05f*fold;
                    V p{105*r*sinf(an)*(1+.12f*v),-v*520,117*r*cosf(an)-26*v};
                    return Vertex(p+V{pose.lagX*v*v*1.6f,0,pose.lagY*v*v*1.4f},Paint(rgb(0xf8f3ea)*(.90f+.10f*fold),CLOTH,.75f),Q{u*900,v*520,0,0});
                },false,float(side));
            }else{
                // A jewelled fan over her left temple with a short plume behind it.
                const float an=.62f;V p=ring(an,2),o=unit(V{p.x,0,p.z}),r=cross(Y,o);
                const V root=p+o*2+Y*4;const V way[5]={root,root+Y*56+o*8-r*4,root+Y*118+o*4-r*20,root+Y*168-o*16-r*52,root+Y*182-o*44-r*96};
                plume(way,46,fit_.feather,3);
                const V low[5]={root,root+Y*40+o*14+r*8,root+Y*84+o*20+r*14,root+Y*122+o*12+r*6,root+Y*140-o*6-r*18};
                plume(low,34,fit_.feather*.86f,5);
                Scope at(g,Frame::look(p+o*5,o,Y));
                for(int i=-3;i<=3;i++){float q=i*.30f;g.rod({0,-8,2},{30*sinf(q),-8+34*cosf(q),3},2.0f,gem,8);g.oval({30*sinf(q),-8+34*cosf(q),4},{4,4,4},Paint(0xf6efe4,GLAZE,.2f),10,8);}
                g.oval({0,-6,5},{10,8,6},Paint(fit_.trim*.9f,BRASS,.2f),14,10);
            }
        }
        (void)hair;
    }
