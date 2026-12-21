#pragma once
#include "craft.hpp"
#include "belongings.hpp"
#include "keyboard.hpp"

namespace jf {
struct Props : Craft {
    using Craft::Craft;
    void document(const Action& a,bool opening){
        for(float s:{1.f,-1.f}){
            g.patch(28,20,[&](float u,float v){
                float x=210*(u-.5f)*s,y=297*v;
                float curl=pageSurface(x,y,a.curl);
                auto paper=Paint(0xfffaef,PAPER,.69);
                paper.kind=PRINT;
                return Vertex(V{x,y,curl+.18f*s},paper,paperUV(s>0?OFFER:opening?TERMS:a.verso?VERSO:COVER,u,v,1));
            });
        }
    }
    // Two punched panels with a laminated lip. Recess the flute between
    // the paper skins. The open grip shows the contents on a low angle.
    void boxEnd(Paint kraft,Paint inside){
        constexpr float lo=139,hi=172,z=136.9f;
        auto end=kraft.tint(.945f);
        box({0,(lo+2)*.5f,z},{360,lo-2,6.2f},0,end);
        box({0,(220+hi)*.5f,z},{360,220-hi,6.2f},0,end);
        for(float s:{-1.f,1.f}){
            auto edge=[&](float v,float depth){
                float t=pi*(v-.5f);
                return V{s*(43+16.5f*cosf(t)),155.5f+16.5f*sinf(t),depth};
            };
            for(float front:{-1.f,1.f}){
                float here=z+3.1f*front;
                g.patch(1,16,[&](float u,float v){
                    V p=edge(v,here);p.x=mix(p.x,s*180,u);
                    return Vertex(p,end,four(p),Z*front);
                },false,s*front);
            }
            g.patch(1,16,[&](float u,float v){
                V p=edge(v,z+(u-.5f)*6.2f);
                return Vertex(p,inside,four(p));
            },false,s);
            box({s*179.98f,155.5f,z},{.04f,33,6.2f},0,end);
            box({s*119.02f,169,131.77f},{108,95,4.6f},.79f,inside);
        }
        box({0,197,131.77f},{133,46,4.6f},.91f,inside);
        box({0,130.5f,131.77f},{133,16,4.6f},.68f,inside);
        box({0,219.96f,z},{358,.28f,4.1f},.09f,inside.tint(.68f));
        g.patch(596,1,[&](float u,float v){
            V p={356*(u-.5f),220.27f-.18f*v,z+1.9f*cosf(tau*96*u)};
            return Vertex(p,kraft.tint(1.1f),four(p),Y);
        });
        // Semi-transparent tape approximated as a smooth coated patch
        // over the lower fold, with an uneven torn end.
        g.patch(34,1,[&](float u,float v){
            V p={50*(u-.5f)-.67f*v,1+v*(58+3*sinf(19*u)+1.71f*sinf(54*u)),140.19f};
            return Vertex(p,Paint(0xb78151,GLAZE,.39f),four(p),Z);
        });
    }
    void deskPlant(){
        // A blue-green rosette in unglazed terracotta. The outer leaves
        // turn over the lip and show a powdery bloom along their margins.
        Scope local(g,Frame{{-96,135,-29},X*.92f,Y*.92f,Z*.92f});
        Paint earth(0xb9644d,MATTE,.77f);
        spin({},{{0,0},{43,0},{47,3},{57,71},{60,71},{62,73},{62,87},{60,89},{54,89},
                 {53,87},{52,71},{0,71}},earth,64);
        band({0,72,0},60.8f,1.47f,earth.tint(.83f),48,6);
        band({0,83,0},61.83f,.59f,earth.tint(1.22f),48,5);
        cylinder({0,73,0},52,6,Paint(0x3e2922),48);
        Dice rng{38903};
        for(int i=0;i<54;i++){
            float a=tau*rng(),r=rng.range(28,49);
            V p={cosf(a)*r,76,sinf(a)*r};
            g.oval(p,V{3.2f,2.65f,3.8f}*rng.range(.46f,1.44f),Paint(0x946758).tint(.38f+.78f*rng()),7,4);
        }
        for(int i=0;i<44;i++){
            float q=i/44.f;
            float a=i*2.399963f+rng.sym()*.079f;
            V d={cosf(a),0,sinf(a)},side=cross(Y,d);
            float pitch=.179f+1.277f*q+rng.sym()*.089f;
            float L=86-46*q+5*rng.sym();
            V axis=cosf(pitch)*d+Y*sinf(pitch),up=cross(axis,side);
            V start=Y*(87+q*45)+d*(14-11*q);
            float width=24.4f-15.58f*q+rng.sym()*2.11f;
            float cup=6+rng.sym()*1.76f;
            float yaw=rng.sym()*.23f;
            V pigment=mix(rgb(0x46796c),rgb(0xabc272),.14f+.85f*q+.052f*rng.sym());
            g.patch(26,23,[&](float u,float t){
                float a=tau*u,x=sinf(a),y=cosf(a);
                float h=powf(std::max(0.f,sinf(pi*t)),.618f)*(.56f+.96f*t);
                float r=width*h;
                float ridge=bell(x/.147f);
                float curl=t*t*(10.3f-4.7f*q)+(6.12f-3.71f*q)*ss(.8f,1,t);
                V p=start+t*L*axis+side*(r*x+5*sinf(t*pi*.62f)*yaw);
                p+=up*(r*.355f*y+cup*h*(x*x+yaw*x*t)-.62f*h*ridge+curl);
                float edge=ss(.877f,1,fabsf(x));
                float blush=ss(.878f,1,t)+edge*.267f*ss(.42f,1,t);
                V col=mix(pigment,rgb(0xb27a61),sat(blush));
                col*=.58f+.441f*ss(0,.72f,t)+.031f*ridge;
                return Vertex(p,Paint(col,LEAF,.512f),Q{x,t,q,1});
            },true,-1);
        }
    }
    void crate(const Action& a){
        auto kraft=Paint(0xc48b59,PAPER),inside=kraft.tint(.72f);
        box({0,7,0},{360,14,280},2,kraft);
        for(float s:{-1.f,1.f}){
            box({s*177.3f,111,0},{5.4f,218,267},1.27,kraft);
            box({s*177.3f,219.6f,0},{3,1.5f,260},.4,inside);
            Scope panel(g,Frame{}.turn(Y,s>0?0:pi));
            boxEnd(kraft,inside);
        }
        box({0,75,0},{343,123,256},6,inside.tint(.6f));
        deskPlant();
        {
            Scope frame(g,Frame{{-39,132,78}}.turn(Z,-.19).turn(X,.10));
            box({0,87,0},{148,187,21},3,Paint(0x38516a,CLOTH));
            box({1,88,0},{148,181,18},2,Paint(0xf9ebc4,PAPER));
            for(int i=0;i<18;i++){
                Scope t(g,Frame{{-73,i*9.f+15,0}}.turn(X,0));
                band({},14,1.03,brass,10,5);
            }
            box({51,87,10.3f},{5,185,1.6},.34,ochre);
            for(int j=0;j<3;j++){
                V a={-128.f+12*j,-24,-8},b=a+V{-39.f+j*8,196.f-j*15,29};
                g.rod(a,b,4.6f,j==0?coral:carbon);
                g.rod(b-unit(b-a)*20,b,5.1,brass);
            }
        }
        // A folded charcoal fleece. The rolled edges are separate layers
        // with a slightly irregular hem and a little ribbed zipper tape.
        auto fleece=Paint(0x423e43,CLOTH,.9);
        Scope t(g,Fleece::fold());
        Fleece vest{a.velvet};
        Frame fold=a.prop[BOX].model*Fleece::fold();
        auto& hand=a.actor[JUNE].finger[1];
        std::array<V,10> contact{};
        if(vest.press>0)for(int i=0;i<10;i++)
            contact[i]=fold.local(hand[i/2][2+i%2].xyz);
        for(int i=0;i<3;i++){
            auto cloth=fleece.tint(.87f+.08f*i);
            g.patch(i==2?120:64,i==2?58:28,[&](float u,float v){
                float z=117*sinf(pi*(v-.5f));
                V p=vest.cloth(i,tau*u,z);
                float shade=0;
                if(i==2&&vest.press>0){
                    // The broad depression belongs to the weight of
                    // her hand. Each fingertip leaves a shallower local
                    // impression in the pile as she strokes the fleece.
                    float pressure=0;
                    for(V q:contact){
                        V d=p-q;
                        shade=std::max(shade,expf(-dot(d,d)*.00452f));
                        float near=ss(19,6,fabsf(d.y))*ss(85,112,p.y);
                        pressure=std::max(pressure,near*bell(d.x/12.8f,d.z/15.4f));
                    }
                    p.y-=2.24f*pressure*ss(.09f,.713f,vest.press);
                }
                return Vertex(p,cloth,Q{u*357,z,-3171,shade*sat(vest.press*2)});
            },true);
            for(float s:{-1.f,1.f}){
                g.patch(32,1,[&](float u,float v){
                    float a=pi*(u-.5f);
                    return Vertex(vest.cloth(i,mix(pi-a,a,v),117*s),cloth);
                },false,s);
                g.tube(36,6,[&](float f){
                    V p=vest.cloth(i,pi*(f-.5f),117*s);
                    p.z+=s*.39f;
                    return four(p,1.42f);
                },fleece.tint(.87f),Y);
            }
        }
        auto zip=Paint(0x272931,CLOTH,.75);
        g.patch(6,32,[&](float u,float v){
            return Vertex(vest.top(-26+18*(u-.5f),205*(.5f-v))+Y*1.36f,zip);
        });
        for(float x:{-34.f,-18.f})
            g.tube(32,6,[&](float u){return four(vest.top(x,205*(u-.5f))+Y*1.43f,.69f);},fleece.tint(1.47f));
        for(int i=0;i<53;i++){
            float z=99-3.79f*i;
            box(vest.top(-26,z)+Y*2.74f,{7.38f,1.65f,2.39f},.42f,iron.tint(1.4f));
        }
        V tab=vest.top(-26,-75);
        box(tab+Y*4,{14,5,21},1.9,nickel);
        Scope pull(g,Frame{tab+Y*6}.turn(Y,.273f));
        box({0,1,7},{4,3.5f,14},1.1f,iron);
        box({0,1,22},{9,3.9f,21},1.7f,nickel);
        box({0,3,27},{4,1,6},.35f,iron);
    }
    void mug(Paint paint,float level=76,float t=-1){
        spin({},{{0,0},{29,0},{33,.5f},{37,4},{39,11},{40.7f,95},{40,99},{38,100},{36,99},{35,96},{34,15},{30,11},{0,11}},paint,48);
        band({0,99,0},38,1.14,paint.tint(1.16f),48);
        band({0,5,0},36,.67,paint.tint(.78f));
        g.curve({Q{-38,79,0,10},Q{-59,81,0,7},Q{-70,71,0,6.7f},Q{-72,53,0,6.5f},Q{-62,33,0,6.8f},Q{-36,24,0,9}},paint,30,14);
        float ripples=t<0?0:ss(2.38f,1.296f,t);
        Paint brew(t<0?0x442217:0x823f19,GLAZE,.112f);
        // Contact waves widen in a deepening pool of tea. The small
        // bubbles collect on the far side underneath the glaze.
        g.patch(53,27,[&](float u,float v){
            float a=tau*u,r=35.16f*v;
            float h=(2.24f-.96f*v)*sinf(.69f*r-32.62f*t+.27f*sinf(3*a));
            h+=.427f*cosf(.89f*r-47*t+6.18f*v*sinf(a));
            h*=ss(0,4,r)*ss(35,25,r);
            h-=2.1f*bell(r/5.1f);
            h+=4.21f*bell((r-7)/2.28f);
            return Vertex(V{r*sinf(a),level+ripples*h+1.48f*ss(.92f,1,v),r*cosf(a)},brew);
        },true);
        band({0,level,0},33.8,.71f,Paint(0xaf7640,GLAZE,.42f));
        Dice seed{25};
        for(int i=0;i<43;i++){
            float a=seed.range(.3,2.89),s=seed.range(.33,1.49);
            float radius=seed.range(28.45f,32.4f)-s;
            a+=ripples*sinf(a*13+t*6)*.026f;
            g.oval({radius*sinf(a),level+.14f,radius*cosf(a)},V{1,.63f,1}*s,Paint(0xab693a,GLAZE,.137f),9,5);
        }
        if(t>=0&&t<1.714f){
            for(int i=0;i<19;i++){
                float phase=seed.range(.0f,1.f)+seed.range(4.f,7.1f)*t;
                float f=phase-floorf(phase),a=seed.range(-pi,pi);
                float radius=6.84f+f*seed.range(4.2f,8.4f);
                float height=1.03f+sinf(f*pi)*seed.range(3.73f,11.8f);
                V p={radius*sinf(a),level+height,radius*cosf(a)};
                float size=std::max(.008f,sinf(f*pi)*seed.range(.32f,.79f)*ss(1.71f,1.37f,t));
                g.oval(p,V{.96f,1.43f,1}*size,Paint(0xe4bb86,WATER,.11),8,5);
            }
        }
    }
    static Frame spoutLip(){return Frame{{-128,134,0}}.turn(Z,.44f);}
    void stream(const Action& a){
        float t=a.pouring;
        if(t<0||t>=1.438f)return;
        auto& pot=a.prop[KETTLE].model;
        auto& cup=a.prop[MUG2].model;
        // Water spreads across the bottom of the spout, clings to the
        // edge, then narrows in free fall. Sample a parcel's launch time
        // along the jet so the tail reaches the cup after the flow stops.
        Frame lip=pot*spoutLip();
        V from=lip.at({-10.05f,2.72f,0});
        V to=cup.at({1+2*sinf(8*t),a.teaLevel()-3,1.67f*cosf(11*t)});
        float fall=root(2*fmaxf(from.y-to.y,1)/9810.f);
        float speed=std::max(104.f,len((to-from)*V{1,0,1})/fall);
        Paint water(0xefdebd,WATER,.13f);
        g.tube(83,28,[&](float u){
            float age=fall*u,launch=t-age;
            V v=from+(to-from)*V{u,u*u,u};
            float eddy=ss(0,.13f,u);
            v-=lip.y*(13.82f*(1-eddy));
            v+=V{.718f*sinf(28*launch-9*u),0,.57f*cosf(31*launch-8*u)}*sinf(u*pi);
            float width=5.42f+.217f*cosf(61*launch-5*u)+.24f*sinf(99*launch-10*u);
            float r=width*sqrtf(speed/hypotf(speed,9810.f*age));
            r*=ss(1.264f,1.17f,launch);
            r*=1+.082f*eddy*cosf(146*launch-4*u)+.16f*(1-eddy);
            return four(pot.local(v),std::max(.001f,r));
        },water,Z);
        // A pair of beads pinch off as the tail breaks. Keep identical
        // topology during the pour for shutter samples and Blender keys.
        for(int i=0;i<2;i++){
            float age=t-(1.24f+.025f*i);
            float u=sat(age/fall);
            auto point=from+(to-from)*V{u,u*u,u};
            point+=lip.z*((i?1.51f:-1.18f)*sinf(pi*u));
            float radius=(2.4f-.53f*i)*ss(-.022f,.015f,age)*ss(1,.94f,u);
            g.oval(pot.local(point),vec(std::max(.008f,radius)),water,16,10);
        }
    }
    void phone(const Action& a){
        // The grip is measured towards his fingertips. The top bezel is there.
        Scope object(g,Frame{}.turn(Y,pi));
        auto slate=Paint(0x28324a,STEEL,.36),caseback=Paint(0x253448,GLAZE,.26);
        box({0,4.5f,0},{74,9,155},4.42f,slate,4);
        box({0,.51f,0},{68,1.12,149},.53f,caseback,2);
        box({0,8.59f,0},{69,.93,149},.44f,carbon,3);
        box({-17,-1,-52},{27,3,33},1.4f,night,3);
        for(int k=0;k<2;k++){
            Scope s(g,Frame{{-20,-2.43f,k*14.7f-59.2f}}.turn(X,pi));
            cylinder({},6.51,1.12,slate);cylinder({0,.69f,0},5.31,1.08,carbon);
            cylinder({0,1.3f,0},3.7,.64f,night);
            g.oval({1.06f,1.67f,1.17f},{.88f,.043f,.96f},Paint(0x9aa9c2,GLAZE,.11),10,6);
        }
        box({-9,-2.45f,-51},{4.51,1,4.3},.49,Paint(0xffe4a6),2);
        for(float q:{-1.f,1.f})box({37*q,4.5f,-21+9*q},{1.07,2.91,18},.51f,slate,2);
        for(int k=0;k<12;k++){
            float x=(k-5.5f)*3+(k<6?-7:7);
            g.oval({x,4.6f,77.42f},{.80f,.78f,.16f},carbon,8,6);
        }
        box({0,4.6f,77.37f},{12,2.61,.38f},.17f,carbon,2);
        Scope s(g,Frame{{0,9.07f,0}}.turn(X,-pi*.5));
        card({},68,147,a.clock>=4?LATE:a.clock>=3.62f?CHAT:FEED,.003f+1.38f*a.phone);
        box({0,69.75f,.24f},{15,3.2f,.46f},.22f,carbon,3);
    }
    void sandwich(const Action& a){
        // The crust, holes in the crumb, tomato and folded leaves keep the
        // same bite cutouts. Compress the corner before the teeth meet.
        auto border=[&](float u,float y,float x,float z,float radius,float wave){
            float angle=tau*u;
            float c=cosf(angle),s=sinf(angle);
            float d=1/powf(powf(fabsf(c)*58/x,9)+powf(fabsf(s)*58/z,9),1.f/9.f)*58;
            // A scalloped cut across the far corner, in millimetres.
            // Intersect each layer with the same incisor arc. Subtracting
            // a fraction of its radius left a round corner and a full
            // ring of crust where the bite should have been.
            float facing=-.746f*c-.666f*s;
            float across=.666f*c-.746f*s;
            // Measure across the cut near the edge. Once the jaw
            // releases, compressed crumb rebounds less than the crust.
            float u0=59*across,u2=u0*u0;
            float depth=31.27f+.0141f*u2+.0000166f*u2*u2;
            float scallop=1.5f*cosf(u0*.619f+.047f*y)+.93f*cosf(1.23f*u0+.21f);
            float crumb=.575f*sinf(angle*54+.44f*y)+.461f*sinf(angle*91+.76f*y);
            float plane=(depth+scallop+crumb+.081f*wave)/fmaxf(.32f,facing);
            float old=bell((c+.772f)/.195f,(s-.635f)/.195f);
            float rim=1.45f*sinf(angle*5+.027f*y)+.63f*cosf(angle*12+.08f*y)+wave;
            float notch=old*(15.38f+scallop*.57f)+fmaxf(0,d+rim-plane)*a.bitten;
            float l=(d+rim-notch)*radius;
            float press=ss(32.5f,42.f,facing*l)*ss(50.f,34.f,fabsf(l*across));
            V p={c*l,y,s*l};
            // At contact, the softer outer edge flattens against the
            // corner of his mouth while the crust inside tips down
            // between the two incisors.
            float corner=ss(-29,-12,p.x)*ss(-33,-48,p.z);
            float point=ss(-21,-38,p.x)*ss(-29,-45,p.z);
            float crush=.796f+.02f*ss(58.f,72.f,l)+.137f*corner;
            p.y=22+(y-22)*(1-a.squeeze*press*crush)
                +a.squeeze*press*(2.07f*corner-3.357f*point);
            float crumbs=a.bitten*ss(5,21,notch)*ss(.68f,1,radius);
            p.y+=crumbs*(.46f*crumb-.159f*(y-22));
            p.y+=radius*(.74f*sinf(angle*3+1.8f)+.56f*cosf(angle*5.1f));
            return four(p,ss(2.2f,14,notch));
        };
        auto bread=[&](float y,int seed){
            static constexpr P rim[]={{0,-7.9f},{.23f,-7.9f},{.57f,-7.8f},{.83f,-7.55f},{.92f,-7.3f},
             {.945f,-7.12f},{.96f,-7},{.985f,-6.3f},{1,-3.91f},{1,4.36f},
             {.991f,5.92f},{.963f,6.79f},{.946f,6.93f},{.93f,7.27f},{.841f,7.51f},
             {.77f,7.69f},{.62f,7.89f},{.4f,8.15f},{.19f,8.06f},{0,8.31f}};
            g.patch(148,19,[&](float u,float v){
                auto p=rim[int(roundf(v*19))];
                auto q=border(u,y+p.y,61,55,p.x,0);
                float crust=ss(.942f,.961f,p.x)*(1-q.w);
                auto dough=mix(rgb(0xffe8ad),rgb(0xb75e25),crust);
                return Vertex(q.xyz,Paint(dough,BREAD),Q{q.x,q.z,q.y+seed*47,crust});
            },true,-1);
        };
        bread(8,0);
        // Cut the fillings back from the bitten edge and vary their rim.
        auto filling=[&](float y,float x,float z,float b,float wriggle,unsigned color){
            g.patch(132,7,[&](float u,float v){
                float roll=ss(.16f,.44f,v)*ss(.84f,.58f,v);
                float thickness=ss(.31f,.69f,v)-.5f;
                float edge=1-sq(2*v-1);
                float radial=ss(-.17f,.22f,v)*ss(1.17f,.78f,v);
                float displacement=wriggle*(3*sinf(37*u)+1.52f*sinf(81*u+4.115f));
                float height=y+b*thickness+edge*displacement*.77f;
                Q q=border(u,height,x,z,radial*(.947f+.053f*roll),displacement);
                return Vertex(q.xyz,Paint(color,GLAZE,.46f).tint(.78f+.22f*edge),four(q.xyz));
            },true,-1);
        };
        filling(17.9f,60,56,5.38f,.32f,0xf8b12d);
        filling(22,57,54,6.51f,.47f,0xbd5035);
        g.patch(184,11,[&](float u,float t){
            float k=1.8f*sinf(tau*24*u+3.21f*t)+sinf(tau*37*u-t*4);
            float h=26+t*t*(3*sinf(tau*11*u)+1.36f*k);
            auto q=border(u,h,64,59,t,4*sinf(13*u*tau)+k);
            return Vertex(q.xyz,Paint(0x82a434,LEAF).tint(.87f+.14f*k),Q{u,t,0,0});
        },true);
        bread(36,1);
    }
    static float scrape(const Action& a){
        // The question takes place after the dig. Its local film
        // clock starts over, but the carton is the same one.
        return a.clock>.976f?1:ss(22.813f,23.197f,a.time);
    }
    static float melted(float clock){return ss(1.04f,2.63f,clock);}
    void carton(float clock=.99f,float drag=0){
        spin({},{{0,0},{46,0},{48,2},{52,108},{51,110},{49,107},{47,68},{0,68}},Paint(0xffdb98,PAPER),40);
        band({0,108,0},51,2.4f,coral);
        band({0,4,0},47,1.75,coral);
        g.patch(60,2,[&](float u,float t){
            float a=u*tau+pi*.5f;
            V dir={sinf(a),0,cosf(a)};
            return Vertex(dir*(48.4f+3.8f*t)+Y*(4+101*t),Paint(0xffffff,PRINT),paperUV(ICECREAM,u*2,t),dir);
        },true);
        // Marks from the spoon run across the whole surface. The
        // furrows settle into a shallow pool long before sunrise. Keep
        // the meniscus at the paper wall, even after the last ridge goes.
        float thaw=melted(clock);
        float soft=ss(.99f,1.87f,clock);
        auto vanilla=Paint(mix(rgb(0xffe6bd),rgb(0xffedc6),soft),GLAZE,.56f-.37f*soft);
        auto cream=[&](float x,float z,float r){
            float y=94.3f-8.71f*bell((z-19+.48f*x)/16);
            y-=12.6f*bell((z+13+.39f*x+.0083f*x*x)/16,(x-4)/41);
            // The leading lip enters near (32,27), then the bowl
            // cuts towards (1,4). Leave a depression the size of
            // the scoop and a little curl of displaced cream.
            float along=.8f*(x-15)+.6f*(z-14);
            float across=.8f*(z-14)-.6f*(x-15);
            float shelf=bell((along+2)/22);
            float cut=shelf*bell(across/12.72f);
            float fold=shelf*bell((across+14.1f)/3.5f);
            y+=drag*(3.36f*fold-14.86f*cut);
            float lip=bell((z-4+.37f*x)/4.5f,(x-5)/41)+bell((z+27+.46f*x)/6,(x+19)/34);
            y+=5.31f*lip;
            float rough=.66f*sinf(z*1.137f+x*.249f)+.87f*cosf(.78f*x-2.16f*z)*sinf(x-.752f*z);
            y+=rough*(.7f+lip*.32f)*(1-soft);
            float peak=mix(std::max(69.1f,y),75.14f,thaw);
            return peak+1.73f*bell((r-49)/2.18f);
        };
        g.patch(88,42,[&](float u,float t){
            float r=t*49,a=tau*u,x=r*sinf(a),z=r*cosf(a);
            float h=cream(x,z,r);
            float grain=.013f*sinf(x*3+z*2)*cosf(z*8+x*5);
            float dark=bell((t-.98f)/.073f);
            return Vertex(V{x,h,z},vanilla.tint(.99f+grain-.195f*dark),Q{x,z,0,0},
                          t==0?Y:V{});
        },true,-1);
        Dice dice{20};
        // Vanilla bean fragments, and tiny bubbles left around the edges.
        for(int i=0;i<48;i++){
            float a=i*2.4f,r=dice.range(7,46);
            bool bubble=i>26;
            if(bubble)r=dice.range(40.2f,46.4f);
            float x=r*sinf(a),z=r*cosf(a);
            float size=bubble?dice.range(.36f,1.31f)*(.13f+.87f*soft):dice.range(.12f,.48f);
            auto tint=bubble?vanilla.tint(.91f):Paint(0x633825);
            g.oval({x,cream(x,z,r)-.094f*size,z},V{1,.52f,bubble?1:.65f}*size,tint,7,5);
        }
        // Residue just inside the lip, untouched when the centre melts.
        for(int i=0;i<17;i++){
            float a=i*2.42f;
            float r=dice.range(.58f,2.36f);
            float h=dice.range(90,100);
            float d=47+(h-68)*.051f;
            Scope spot(g,Frame{{d*sinf(a),h,d*cosf(a)}}.turn(Y,a));
            g.oval({0,0,0},{r*1.69f,r*.832f,r*.61f},vanilla.tint(.942f),9,6);
        }
    }
    void spoon(float scoop){
        auto silver=Paint(0xa2a6b1,STEEL,.217);
        g.curve({Q{0,25,-89,5},Q{0,25,-75,7.4},Q{0,25,-33,5.8},Q{0,24,6,4},Q{0,20,23,5.41}},silver,40,18,Y,.27);
        g.oval({0,25,-88},{5.32f,1.52f,6.32f},silver,16,10);
        g.curve({Q{0,26.4f,-86,1.12},Q{0,26.8f,-76,1.49},Q{0,26.28f,-40,.43}},nickel,24,8,Y,.34);
        g.patch(56,30,[&](float u,float v){
            float a=u*tau,side=cosf(v*pi),r=sinf(v*pi);
            V p={18*sinf(a)*r,11+11*r*r+.69f*side,50+31*cosf(a)*r};
            return Vertex(p,silver,Q{u,v,0,0},v==0?Y:v==1?-Y:V{});
        },true,-1);
        // The portion recedes into the bowl, leaving a fine smear.
        if(scoop>0){
            auto vanilla=Paint(0xffecc7,MATTE,.45);
            g.patch(40,22,[&](float u,float v){
                float a=tau*u,b=(v-.5f)*pi;
                float x=sinf(a)*cosf(b),y=sinf(b),z=cosf(a)*cosf(b);
                float h=bell((x+.38f)/.34f,(z+.19f)/.36f);
                float n=.44f*sinf(11*y+13*x)*cosf(17*z)+.36f*cosf(21*y+19*z);
                float r=sqrtf(scoop);
                // Offset the lower hemisphere from the actual spoon
                // profile. The ice recedes toward the lip of the bowl.
                float curl=bell((z-.28f)/.5f,(x+.21f)/.41f);
                float bx=(12.84f*x-.36f*n)*r,bz=74-13*r+(17.21f*z+.34f*n)*r;
                float base=11.36f+11*(sq(bx/18)+sq((bz-50)/31));
                float height=base+r*(.34f+sat(y+.096f)*(14.36f+2.3f*h+.86f*curl+n));
                V point={bx,height,bz};
                return Vertex(point,vanilla.tint(.971f+.041f*n-.065f*curl+.022f*sinf(z*24+r*5)),Q{u,v,0,0});
            },true);
        }
    }
    void kettle(float open){
        // Spun enamel, with a crimped steel foot, a rolled rim and a
        // sprung whistle. The black overmould follows the hand's grip arc.
        Paint stove(0x167d77,GLAZE,.152f), trim(0x58afa4,GLAZE,.188f);
        Paint rubber(0x26242a,GLAZE,.34f),silver(0xb6b7b2,STEEL,.20f);
        spin({},{{0,0},{80,0},{89,.43},{94,3},{98,9},{101,20},{102.2,34},{101.4,47},
                 {99,60},{94,74},{88.5,87},{81,101},{70,115},{57,128},{49,132},{48,136},
                 {48,139},{44,139},{42,135},{0,135}},stove,84);
        band({0,6,0},95.7f,3.63,iron,70);
        band({0,10.2f,0},98.22f,1.32,silver,72);
        band({0,15,0},99.62f,.64f,trim,72);
        band({0,112,0},72.88f,.664f,trim,72);
        band({0,135,0},49,3,iron,64);
        spin({},{{0,136},{51,136},{53,138},{53,140},{51,142},{43,145},{27,148},{17,149},{0,149}},stove.tint(1.07f),68);
        band({0,140,0},52,1.51f,brass,62);
        cylinder({0,148,0},13,4,silver);
        spin({},{{0,151},{9,151},{10,155},{14,158},{18,164},{18,168},{15,171},{11,172},{0,173}},rubber,42);
        cylinder({0,172,0},5,1.1,brass);
        // Move the sockets to either side of the whistle boss.
        for(float s:{-1.f,1.f}){
            g.curve({Q{s*69,93,12,9},Q{s*79,108,12,10},Q{s*82,148,8,6},
                     Q{s*81,193,6,6},Q{s*71,224,1,8},Q{s*57,243,0,9}},silver,27,16,Y,.72f);
            Scope foot(g,Frame{{s*74,102,12}}.turn(Z,-s*.21f));
            box({0,0,0},{23,24,27},6,rubber,3);
            box({0,0,14},{14,23,3},1.37f,iron,2);
            stud({0,1,15.5f},4.45f,2.75f,brass);
            box({0,1,18.18f},{6.52f,.82f,.73f},.35f,iron);
        }
        const vector<Q> handle={Q{-72,217,2,10},Q{-64,233,0,12},Q{-55,244,0,12},
            Q{-42,253,0,13},Q{-18,259,0,14},Q{0,260,0,14},Q{18,259,0,14},
            Q{42,253,0,13},Q{55,244,0,12},Q{64,233,0,12},Q{72,217,2,10}};
        g.curve(handle,rubber,53,22,Z,.92f);
        for(float s:{-1.f,1.f}){
            Scope ring(g,Frame{{s*69,223,1}}.turn(Z,s*.442f));
            band({},10.28f,1.14f,brass,24,6);
        }
        for(int i=-6;i<=6;i++){
            float x=i*6.3f;
            Scope groove(g,Frame{{x,260-.0036f*x*x,0}}.turn(Z,pi*.5f-x*.0077f));
            band({},13.49f-.00066f*x*x,.431f,rubber.tint(.719f),24,5);
        }
        g.curve({Q{-61,38,0,34},Q{-84,58,0,30},Q{-108,88,0,23},
                 Q{-121,118,0,18.4f},Q{-128,134,0,18.1f}},stove,31,34);
        Scope lip(g,spoutLip());
        // The rolled collar is open all the way to the inner wall.
        // When the whistle swings out, the liquid clears the lower lip.
        spin({},{{18.7f,-5},{19.2f,-4},{19.2f,2},{18.9f,3.1f},{18.1f,3.7f},
                 {16.8f,3.7f},{16.1f,3.3f},{15.6f,2.6f},{15.5f,1.87f}},silver,56);
        band({0,.57f,0},19.09f,.93f,brass,56);
        band({0,3.22f,0},17.49f,.694f,silver,56);
        spin({},{{15.68f,2.12f},{15.37f,.16f},{15.02f,-7},{15.1f,-13.62f}},
             Paint(0x464135,STEEL,.39f),56);
        spin({},{{15.2f,-7.17f},{14.7f,-8.36f},{13.62f,-13},{0,-14}},
             Paint(0x171213,MATTE,.79f),56);
        band({0,-1.7f,0},15.116f,.37f,iron,48);
        Scope flap(g,Frame{{19,4,0}}.turn(Z,-1.948f*open).offset({-19,-4,0}));
        spin({},{{0,4},{19,4},{19,9},{17,13},{11,15},{5,15},{4,14},{4,10},{0,10}},rubber,42);
        cylinder({0,13,0},10,1,iron);
        cylinder({0,14,0},5.1f,1.6f,night);
        band({0,15,0},5.4f,1,silver);
        box({18,6,0},{11,16,13},2.65f,iron,2);
        stud({20,6,6},3.53f,1.65f,brass);
        g.rod({20,11,0},{32,23,0},2.3,silver,10);
        box({35,22,0},{16,6,14},2.79f,rubber,3);
    }
    // One set of pad positions drives both the film and the editable
    // laptop in the apartment. A prop on a shelf has all its keys up.
    struct Pads {
        V tips[5];
        explicit Pads(const Action* a){
            if(!a||!a->actor[JUNE].visible||a->screen<=0||!a->prop[LAPTOP].visible){
                for(auto& pad:tips)pad=Y*80;
                return;
            }
            const auto& deck=a->prop[LAPTOP].model;
            for(int k=0;k<5;k++){
                Q f=a->actor[JUNE].finger[0][k][3];
                tips[k]=deck.local(f.xyz)-Y*f.w;
            }
        }
    };
    void laptop(float screen,const Action* action=nullptr,const string& held={}){
        auto shell=Paint(0x97999f,STEEL,.37);
        auto bevel=Paint(0xc7c7c7,STEEL,.28);
        auto gasket=Paint(0x303036,MATTE,.58);
        box({0,5.6f,0},{319.7f,11,229.8f},5.16,shell,2);
        box({0,9.7f,0},{320,1,230},.48,iron);
        box({0,11,0},{320,2,230},.95,bevel);
        box({0,11.6f,0},{319,1.1f,229},.52,shell);
        box({0,12,-28},{296,1,125},.46f,gasket,2);
        box({0,12.4f,-28},{294,.5f,123},.23f,ink);
        Pads pads(action);
        keyboard([&](int,float x,float z,float w,float h,const char* name){
            float travel=!held.empty()&&held==name?keyStroke:keyTravel(pads.tips,x,z,w,h);
            float top=15.61f-travel;
            box({x,top-1.45f,z},{w,2.9f,h},1.17f,gasket);
            g.patch(1,1,[&](float u,float v){
                V p{x+(w-2.39f)*(u-.5f),top+.027f,z+(h-2.39f)*(.5f-v)};
                return Vertex(p,Paint(0xffffff,PRINT,.514f),
                              paperUV(KEYCAPS,(150+p.x)/300,(38-p.z)/132),Y);
            });
        });
        box({0,12.1f,74},{115,1.04f,61},.46f,iron);
        box({0,12.56f,74},{113.4f,1.06f,59.3f},.45f,bevel);
        box({0,12.9f,74},{112.9f,.66f,58.87f},.29f,shell);
        // The ports and hinge read in profile when she leans over the screen.
        for(float s:{-1.f,1.f}){
            for(int k=0;k<2;k++){
                float z=-78+21*k;
                box({159.7f*s,6.66f,z},{.71f,4.13f,13.63f},.35f,iron);
                box({160.02f*s,6.66f,z},{.25f,2.61f,11.93f},.11f,ink);
                box({160.14f*s,6.66f,z},{.15f,.65f,9.84f},.07f,nickel);
            }
            Scope axle(g,Frame{{s*117,16.38f,-106}}.turn(Z,-pi*.5f));
            cylinder({0,-21,0},5.33f,42,iron,22);
            cylinder({0,-17,0},5.52f,34,nickel,22);
        }
        Scope lid(g,Frame{{0,21,-108}}.turn(X,1.57f-(screen>0?1.92f:0)));
        box({0,107,0},{320,218,9},4.45f,shell,2);
        box({0,108,4.5f},{314,207,2},.8,carbon);
        card({0,109,5.6f},297,184,MAIL,.035f+screen*.84f);
        stud({0,109,-5.3f},18,1,iron);
        stud({0,208,5.6f},1.9,1,night);
    }
    void build(const Action& a,bool opening=false,std::array<size_t,COUNT>* lengths=nullptr){
        for(int i=0;i<COUNT;i++){
            const auto& p=a.prop[i];if(!p.visible)continue;
            size_t start=g.v.size();
            Scope s(g,p.model);
            switch(i){
                case LETTER:document(a,opening);break;
                case BOX:crate(a);break;
                case TUMBLER:break; // resolved analytically in water.metal
                case PHONE:phone(a);break;
                case SANDWICH:sandwich(a);break;
                case CARTON:carton(a.clock,scrape(a));break;
                case SPOON:spoon(a.scoop);break;
                case KETTLE:kettle(a.lid());stream(a);break;
                case MUG:mug(coral);break;
                case MUG2:mug(teal,a.teaLevel(),a.pouring);break;
                case LAPTOP:laptop(a.screen,&a);break;
                case PLATE:
                    spin({},{{0,1},{64,1},{67,3},{94,9},{96,13},{94,14},{62,7},{0,7}},white,48);band({0,14,0},92,.8,teal,48);break;
            }
            if(lengths)(*lengths)[i]=g.v.size()-start;
            if(i==KETTLE&&p.model.o.z<-1100)
                for(size_t k=start;k<g.v.size();k++)g.v[k].p.w+=32;
        }
    }
};
} // namespace jf
