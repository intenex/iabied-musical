// Part of Wear (costumes.hpp): what people wear on their heads out of doors today. `feather` is the hat's colour, `trim` its badge.
    // How a hat sits: where its rim is on the head, the size of the crown that hair has to fit into.
    void squeeze(size_t a,size_t z,Frame hat,float rx,float rz,float high){
        float inv=1/dot(hat.x,hat.x);
        for(size_t i=a;i<z;i++){
            auto& v=g.v[i];if(int(v.p.w)!=HAIR)continue;
            V q=hat.local(v.p.xyz)*inv;if(q.y<-34)continue;
            float in=ss(-34,-14,q.y),r=hypotf(q.x/rx,q.z/rz),limit=.89f*powf(fmaxf(.02f,root(1-sq(sat(q.y/high)))),.74f);
            if(r>limit){float k=limit/r;V t=q;t.x*=k;t.z*=k;q=mix(q,t,in);}
            q.y=fminf(q.y,high*.90f);v.p.xyz=hat.at(q);
        }
    }
    void outdoors(size_t a,size_t z){
        const Paint cloth_(fit_.feather,JERSEY,.84f),badge(fit_.trim,BRASS,.28f),patent(0x0d0c0e,ENAMEL,.18f);
        auto oval=[](float an,float rx,float rz,float y){return V{rx*sinf(an),y,rz*cosf(an)};};
        const bool him=who!=JUNE&&who!=ADA;const float w=who==ADA?1.02f:him?1.03f:1.f; // heads differ a little
        if(fit_.lid==Lid::BOBBLE||fit_.lid==Lid::BEANIE){
            // Hand-knitted: ribs running up to the crown, a turned-back cuff, and for a child or a cold night a bobble.
            const Frame f=head*Frame{{0,44,-12}}.turn(X,-.13f);const float rx=101*w,rz=113*w,high=112;squeeze(a,z,f,rx,rz,high);
            Scope s(g,f);const Paint wool(fit_.feather,KNIT,.88f),turned(fit_.second,KNIT,.88f);
            auto dome=[&](float an,float t){float q=t*pi*.5f,r=powf(fmaxf(0.f,cosf(q)),.72f),rib=1+.018f*cosf(an*34)*ss(1,.7f,t);return V{rx*1.03f*r*rib*sinf(an),high*sinf(q)*(1+.012f*sinf(an*2+1)),rz*1.03f*r*rib*cosf(an)};};
            g.patch(204,26,[&](float u,float t){return Vertex(dome(u*tau,t),wool.tint(1-.10f*cosf(u*tau*34)*-1.f*.5f),Q{u*690,t*190,1,0});},true);
            g.patch(204,24,[&](float u,float t){// the cuff, and round under its edge to the inside
                float an=u*tau,q=mix(-1.1f,1.f,t),b=q>0?powf(sinf(pi*q),.5f):0,rib=1+.020f*cosf(an*34),in=q<0?-16*ss(0,-.35f,q):0;return Vertex(V{(rx*1.03f+6*b+in)*rib*sinf(an),q>0?-14+48*q:-14-3*sinf(pi*fminf(1,-q*2.8f))+40*ss(-.3f,-1.1f,q),(rz*1.03f+6*b+in)*rib*cosf(an)},turned.tint(q<0?.7f:1+.05f*cosf(an*34)),Q{u*690,t*48,1,0});},true);
            if(fit_.lid==Lid::BOBBLE){
                Dice d{71};d();const V c{pose.lagX*.25f,high+22,pose.lagY*.2f};
                g.oval(c,{25,24,25},wool.tint(.9f),24,16);
                for(int i=0;i<900;i++){float y=d.sym(),an=d()*tau,r=root(fmaxf(0.f,1-y*y));V o{r*cosf(an),y,r*sinf(an)};float l=d.range(29,36);V side=unit(cross(o,V{.3f,.8f,.5f}));
                    g.tube(4,4,[&](float u){return four(c+o*(l*(.55f+.45f*u))+side*(3*u*u*d.sym()*.2f),2.1f*(1-.55f*u));},(i%3?wool:turned).tint(d.range(.86f,1.14f)),side);}
            }
        }else if(fit_.lid==Lid::PEAKED){
            // A police officer's cap: a chequered band, a wide crown that rises at the front, a patent peak and a badge.
            const Frame f=head*Frame{{0,62,-12}}.turn(X,-.05f);const float rx=103*w,rz=114*w;squeeze(a,z,f,rx,rz,84);
            Scope s(g,f);const Paint band(fit_.second,JERSEY,.8f);
            g.patch(96,6,[&](float u,float t){V p=oval(u*tau,rx+1.5f*sinf(pi*t),rz+1.5f*sinf(pi*t),-6+36*t);return Vertex(p,band,Q{u*690,t*36,0,0});},true);
            // the crown springs outwards from the band and is taut over a wire
            auto lift=[](float an){return 12*cosf(an)+4;};
            g.patch(96,14,[&](float u,float t){float an=u*tau,q=sinf(t*pi*.5f);return Vertex(oval(an,rx+26*q,rz+25*q,29+(26+lift(an))*powf(t,1.25f)),cloth_,Q{u*760,t*50,0,0});},true);
            g.tube(96,8,[&](float u){float an=u*tau;return four(oval(an,rx+26.5f,rz+25.5f,56+lift(an)),2.6f);},cloth_.tint(.7f));
            g.patch(96,14,[&](float u,float t){float an=u*tau,k=1-t;return Vertex(V{(rx+26)*k*sinf(an),56+lift(an)*k+10*sinf(t*pi*.5f)-7*bell((t-.25f)/.2f),(rz+25)*k*cosf(an)},cloth_.tint(1.05f),Q{(rx+26)*k*sinf(an),(rz+25)*k*cosf(an),0,0});},true);
            auto peak=[&](float an,float t){const float out=58*powf(fmaxf(0.f,cosf(an*pi*.5f/1.15f)),.55f)*t;V p=oval(an,rx+1+out*.30f,rz+1+out,-5-(17*t*t+13*t)*ss(1.15f,.75f,fabsf(an)));return p;};
            for(int side:{1,-1})g.patch(48,10,[&](float u,float t){return Vertex(peak(mix(-1.15f,1.15f,u),t)+Y*(side*1.2f),patent);},false,float(-side));
            g.tube(48,7,[&](float u){return four(peak(mix(-1.15f,1.15f,u),1),2.f);},patent);
            g.tube(60,6,[&](float u){float an=mix(-1.25f,1.25f,u);return four(oval(an,rx+4,rz+5,3-4*cosf(an)),2.6f);},badge); // the cord over it
            for(int e:{-1,1}){V p=oval(e*1.25f,rx+4,rz+4,3);g.oval(p,{5,5,4},badge,14,10);}
            Scope at(g,Frame::look({0,33,rz+14},{0,.32f,.95f},Y));
            g.patch(40,8,[&](float u,float t){float an=u*tau,r=t*(17+1.8f*cosf(an*8));return Vertex(V{r*sinf(an),r*1.1f*cosf(an),5*(1-t*t)},badge);},true);g.oval({0,0,5},{7,8,3},badge.tint(1.15f),18,10);
        }else if(fit_.lid==Lid::BERET){
            // A soldier's beret, pulled down over the right ear, the badge above the left eye.
            const Frame f=head*Frame{{0,60,-10}}.turn(X,-.10f).turn(Z,.07f);const float rx=103*w,rz=115*w;squeeze(a,z,f,rx,rz,70);
            Scope s(g,f);const Paint felt(fit_.feather,VELVET,.80f),hide(0x17130f,JERSEY,.6f);
            g.patch(90,5,[&](float u,float t){V p=oval(u*tau,rx+2.2f*sinf(pi*t),rz+2.2f*sinf(pi*t),-7+13*t);return Vertex(p,hide,Q{u*690,t*13,0,0});},true);
            g.patch(110,34,[&](float u,float t){
                float an=u*tau,out=sinf(fminf(1,t/.42f)*pi*.5f),in=ss(.40f,1,t),r=(1+.27f*out)*(1-in)+0;
                float y=5+40*sinf(fminf(1,t/.55f)*pi*.5f)+9*ss(.5f,1,t),over=ss(.0f,.5f,t);
                V p{rx*r*sinf(an),y,rz*r*cosf(an)};
                p.x-=22*over;const float side=-p.x/rx; // it falls towards the right ear and stands on the left
                p.y+=over*(-30*ss(.0f,1.35f,side)+15*ss(-.1f,1.1f,-side))+over*(1-in)*(2.6f*sinf(an*5+t*6)+1.6f*sinf(an*9-t*4));
                return Vertex(p,felt,Q{p.x,p.z,3.2f,0});},true);
            Scope at(g,Frame::look({38,29,rz+5},{.32f,.18f,.93f},Y));
            g.patch(32,4,[&](float u,float t){float an=u*tau,r=t*17;return Vertex(V{r*sinf(an),r*1.25f*cosf(an),2.4f*(1-t*t)},Paint(fit_.second,JERSEY,.8f));},true);
            g.patch(32,6,[&](float u,float t){float an=u*tau,r=t*(10+1.5f*cosf(an*5));return Vertex(V{r*sinf(an),r*1.1f*cosf(an),2+4*(1-t*t)},badge);},true);
        }else if(fit_.lid==Lid::HARDHAT){
            // A builder's helmet: a moulded shell with three ribs and a short peak.
            const Frame f=head*Frame{{0,58,-10}}.turn(X,-.07f);const float rx=112*w,rz=126*w,high=112;squeeze(a,z,f,rx*.93f,rz*.93f,high);
            Scope s(g,f);const Paint shell(fit_.feather,GLAZE,.30f);
            auto dome=[&](float an,float t){float q=t*pi*.5f,r=powf(fmaxf(0.f,cosf(q)),.80f);V p{rx*r*sinf(an),high*sinf(q),rz*r*cosf(an)};
                float rib=0;for(float c:{-30.f,0.f,30.f})rib=fmaxf(rib,bell((p.x-c)/(c==0?9.f:6.f)));return p+unit(V{p.x*.6f,p.y+20,p.z*.5f})*(8*rib*ss(.12f,.35f,t));};
            g.patch(160,34,[&](float u,float t){return Vertex(dome(u*tau,t),shell);},true);
            auto brim=[&](float an,float t){float front=ss(-.1f,.9f,cosf(an)),out=(9+44*powf(front,1.3f))*t;V p=oval(an,rx+out*.5f,rz+out,-2-9*t*t*front-3*t);return p;};
            for(int side:{1,-1})g.patch(110,7,[&](float u,float t){return Vertex(brim(u*tau,t)+Y*(side*1.5f),shell.tint(side>0?1.f:.7f));},true,float(-side));
            g.tube(110,7,[&](float u){return four(brim(u*tau,1),2.4f);},shell);
            g.patch(80,4,[&](float u,float t){V p=oval(u*tau,rx+1.2f,rz+1.2f,1+9*t);return Vertex(p,shell.tint(.86f));},true);
        }
    }
