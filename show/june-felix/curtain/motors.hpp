#pragma once
#include "pavement.hpp"

namespace jf::curtain {
// Park two little family cars along the pavement. Local +X is the
// bonnet, +Z is the kerb side of the red car. The wheelbase and
// shoulders are common. Roof, glass, trim and tail vary by body.
struct Motors : Craft {
    using Craft::Craft;
    struct Spec {uint32_t w,h,count,rays;};
    // The enamel reflections and wheel positions share the same marks.
    inline static constexpr Q sites[]={{-7500,-8789,-7481,1},{5360,-8789,-7481,1},
            {-10350,-9486,-9927,0},{-5175,-9486,-9927,0},{0,-9486,-9927,0},
            {5175,-9486,-9927,0},{10350,-9486,-9927,0}};
    static constexpr Spec probes(unsigned rays=1){
        return {1280,640,unsigned(std::size(sites)),rays};
    }
    bool estate=false;
    Paint lacquer{0xc8463c,GLAZE,.243f},cream{0xf6e8c8,GLAZE,.311f},
          chrome{0xc9c7c0,STEEL,.174f},glass{0x243841,GLASS,.166f},
          gasket{0x242329,MATTE,.539f},rubber{0x27272a,MATTE,.864f},
          well{0x141318,MATTE,.893f},signal{0xfba232,GLAZE,.205f},
          tail{0x921a1e,GLAZE,.217f},lens{0xdcd5b4,GLAZE,.119f};
    static constexpr float axle=1169;
    struct Rail {
        float rear,front,z,r,y;
        Rail grow(float by)const{return {rear-by,front+by,z+by,r+by,y};}
        // 0 and 4 are the sides, 2 and 6 the ends. Form the four
        // corners from tangent arcs. The nose bows slightly forward.
        V at(int i,float u)const{
            float x0=rear+r,x1=front-r,w=z-r;
            auto corner=[&](float x,float zz,int q){
                float a=.5f*pi*(q+u);
                return V{x+sinf(a)*r,y,zz+cosf(a)*r};
            };
            float d=sq(4*u*(1-u));
            switch(i){
                case 0:return {mix(x0,x1,u),y,z+d*13};
                case 1:return corner(x1,w,0);
                case 2:return {front+d*33,y,mix(w,-w,u)};
                case 3:return corner(x1,-w,1);
                case 4:return {mix(x1,x0,u),y,-z-d*13};
                case 5:return corner(x0,-w,2);
                case 6:return {rear-d*16,y,mix(-w,w,u)};
                default:return corner(x0,w,3);
            }
        }
    };
    template<class F> void belt(Paint coat,F rail,int h,int detail=28){
        for(int i=0;i<8;i++){
            int n=i%2?12:(i%4?16:detail);
            g.patch(n,h,[&](float u,float f){
                return Vertex(rail(f).at(i,u),coat,Q{u,f,0,0});
            });
        }
    }
    void bead(Rail q,float radius,Paint dye,int left=0,int right=7){
        for(int i=left;i<=right;i++){
            g.tube(i%2?12:19,7,[&](float u){
                return four(q.at(i,u),radius);
            },dye);
        }
    }
    Rail shell(float y)const{
        float offset=profile((const P[]){{138,-112},{221,-48},{348,-14},{492,0},{656,4},
                         {767,-2},{833,-15},{873,-36},{916,-95},{937,-172}},y);
        float length=profile((const P[]){{138,-82},{283,-24},{442,0},{679,6},{792,-17},
                           {868,-56},{917,-122},{937,-207}},y);
        return {-1878-length,1840+length,857+offset,243+offset*.46f,y};
    }
    float arch(float x)const{
        float offset=fabsf(fabsf(x)-axle);
        if(offset>=379)return 183;
        float h=342+root(sq(361)-sq(offset*.973f));
        return mix(183.f,h,ss(379,354,offset));
    }
    // Each side is a panel with two wheel cutouts. The rolled edge
    // turns into a dark inner liner, leaving the tyres clear to rotate.
    void flanks(){
        for(int i=0;i<8;i++){
            if(i%4){
                g.patch(i%2?17:24,24,[&](float u,float v){
                    return Vertex(shell(183+754*(1-sq(1-v))).at(i,u),lacquer);
                });
                continue;
            }
            float sign=i? -1.f:1.f;
            auto panel=[&](float u,float height,float inner=0.f){
                // Parameterise the rim in plan by its x at the sill.
                // Keep the edge of the arch nearly vertical.
                float x=shell(380).at(i,u).x;
                float end=ss(1554,1611,fabsf(x));
                float h=arch(x);
                float y=mix(h,937.f,height);
                auto q=shell(y);
                V a=q.at(i,u);
                a.x=mix(x,a.x,std::max(end,ss(686,878,y)));
                float dx=fabsf(fabsf(x)-axle);
                float border=std::max(root(sq(y-342)+sq(dx*.97f))-367,dx-360);
                float flare=bell((border-14)/65)*.72f+.43f*bell((border+6)/20);
                float taper=ss(944,818,y)*ss(183,281,y);
                a.z+=sign*(flare*taper*24-inner);
                return a;
            };
            g.patch(248,24,[&](float u,float v){
                return Vertex(panel(u,1-sq(1-v)),lacquer);
            });
            g.patch(248,2,[&](float u,float v){return Vertex(panel(u,0,154*v),well);},false,-1);
            g.tube(248,6,[&](float u){return four(panel(u,0,2),8.1f);},lacquer.tint(.872f));
            g.tube(57,6,[&](float u){return four(panel(.264f+.472f*u,.041f),9);},chrome);
        }
        box({-17,390,0},{3357,421,1092},112,well,3);
        box({0,519,0},{1376,605,1598},84,lacquer.tint(.32f),3);
        for(float side:{-1.f,1.f}){
            for(float end:{-1.f,1.f}){
                Scope house(g,Frame{{end*axle,320,side*622}}.turn(X,pi*.5f*side));
                cylinder({},353,28,well,44,7);
            }
        }
        bead(shell(841).grow(2),9,chrome);
        bead(shell(831).grow(-1),6,gasket);
        for(float side:{-1.f,1.f}){
            auto point=[&](float t){
                return shell(717).at(0,.031f+.938f*t)*V{1,1,side};
            };
            g.tube(32,7,[&](float v){
                return four(point(v),mix(2.8f,4.4f,sinf(v*pi)));
            },estate?cream:brass);
            Scope fuel(g,Frame{{-1318,736,side*858}}.turn(X,side*pi*.5f));
            if((side>0)==estate){
                cylinder({},57,9,gasket,27,3);
                cylinder({0,8,0},51,7,chrome,27,3);
                cylinder({0,14,0},44,6,lacquer,24,2);
                box({24,20,0},{8,9,33},3,chrome);
            }
        }
    }
    void wheel(float end,float side){
        // A slightly loaded contact patch. Compress only the portion
        // below the bottom of the sidewall, leaving the rim circular.
        Scope hub(g,Frame{{end*axle,310,side*746}}.turn(X,side*pi*.5f));
        size_t first=g.v.size();
        spin({},{{170,-89},{216,-98},{264,-99},{292,-91},{310,-77},{318,-58},
                 {319,-43},{312,-40},{312,-34},{319,-31},{320,-9},{316,-7},
                 {316,-2},{320,1},{319,34},{312,36},{312,42},{319,44},
                 {317,67},{306,84},{287,94},{255,101},{226,101},{195,93},{171,87}},rubber,55);
        for(float r:{196.f,233.f,266.f,282.f})
            band({0,r<222?96.f:r<270?100.f:94.f,0},r,2.53f,gasket,54,4);
        if(estate)band({0,99,0},242,8.3f,cream.tint(.86f),56,7);
        // Alternating blocks meet four rain channels.
        for(int i=0;i<47;i++){
            Scope lug(g,Frame{}.turn(Y,tau*i/47));
            for(float s:{-1.f,1.f})
                g.rod({-6,48*s,317},{5,73*s,311},3.7f,gasket,4);
        }
        for(size_t i=first;i<g.v.size();++i){
            V p=g.v[i].p.xyz;
            g.v[i].p.y=std::max(roadCrown(p.z)-1.23f,p.y);
        }
        spin({},{{0,-64},{179,-64},{195,-44},{193,76},{200,85},{199,96},
                 {185,101},{169,82},{154,74},{131,77},{110,79},{0,79}},cream.tint(.87f),44);
        band({0,96,0},189,6,chrome,42,7);
        Paint hubcap=estate?chrome:lacquer;
        spin({},{{0,81},{112,81},{124,87},{128,104},{112,124},{84,134},{44,139},{0,142}},hubcap,39);
        band({0,101,0},126,6.2f,chrome,37,7);
        cylinder({0,136,0},49,12,chrome,24,4);
        cylinder({0,146,0},35,5,estate?lacquer:cream,24,2);
        for(int i=0;i<12;i++){
            Scope slot(g,Frame{}.turn(Y,tau*i/12));
            g.oval({0,78,152},{23,3,10},well,9,5);
            if(i%3==0)cylinder({0,130,83},9,9,chrome,6);
        }
    }
    // A rounded shoulder all the way around the bonnet and boot.
    // The last ring meets a crowned central sheet without a centre pole.
    void lid(Rail q,float amount,float rise,Paint dye){
        belt(dye,[&](float t){
            float a=t*pi*.5f;
            bool bonnet=q.y<1200;
            Rail k=q.grow(-amount*(bonnet?t:1-cosf(a)));
            k.y=q.y+rise*(bonnet?1-sq(1-t):sinf(a));
            return k;
        },8);
        Rail top=q.grow(-amount);top.y+=rise;
        belt(dye,[&](float f){
            Rail k=top;
            float t=.997f*f;
            k.rear=mix(top.rear,top.rear+top.r,t);
            k.front=mix(top.front,top.front-top.r,t);
            k.r=top.r*(1-t);
            k.z-=top.r*t;
            k.y+=10*f;
            return k;
        },4);
        // Coons patch follows the curved side rails on all four edges.
        g.patch(24,18,[&](float u,float v){
            float x=mix(top.rear+top.r,top.front-top.r,u);
            float z=(1-2*v)*(top.z-top.r);
            x+=sq(4*v*(1-v))*mix(-16.f,33.f,u);
            z+=(1-2*v)*sq(4*u*(1-u))*13;
            return Vertex(V{x,top.y+10+11*16*u*v*(1-u)*(1-v),z},dye);
        });
    }
    Rail canopy(float v)const{
        float rear=estate?mix(-1611.f,-1468.f,v):mix(-1522.f,-1044.f,v);
        float front=mix(1049.f,531.f,v);
        float crown=41*v*(1-v);
        return {rear-crown,front+crown,mix(755.f,638.f,v)+2.4f*crown,168-51*v,927+(estate?537:489)*v};
    }
    Rail window(float v)const{return canopy(v).grow(3);}
    void top(){
        bool longRoof=estate;
        lid(shell(937),68,8,lacquer);
        belt(glass,[&](float v){return canopy(v);},14);
        bead(window(.106f),13,gasket);
        bead(window(.097f),8,chrome);
        bead(window(.926f),10,gasket);
        bead(window(.11f),6,chrome);
        belt(lacquer,[&](float v){return canopy(.107f*v).grow(6);},4);
        belt(lacquer,[&](float v){return canopy(.92f+.08f*v).grow(6);},4);
        for(int i:{1,3,5,7}){
            float width=i==1||i==3?.142f:longRoof?.366f:.54f;
            float start=i%4==1?.197f:.803f-width;
            auto rail=[&](float t,float v){
                return canopy(v).grow(6).at(i,start+(t-.5f)*width+width*.5f);
            };
            g.patch(11,13,[&](float u,float v){return Vertex(rail(u,v),lacquer);});
            for(float u:{0.f,1.f})g.tube(13,6,[&](float v){return four(rail(u,v),6);},chrome);
        }
        auto edge=[&](float x,float y,float side){
            Rail r=shell(y);
            float u=ramp(r.rear+r.r,r.front-r.r,x);
            V p=r.at(0,u);
            p.z=side*(p.z+2);
            return p;
        };
        for(float side:{-1.f,1.f}){
            // Divide the glass, pin the shut lines to the curved skin.
            for(float x:{-128.f,-886.f}){
                if(!longRoof&&x< -300)continue;
                auto post=[&](float v,float dx){
                    Rail q=window(v);
                    float a=x+dx+v*(x< -300?43.f:-33.f);
                    float u=ramp(q.rear+q.r,q.front-q.r,a);
                    return q.at(0,u)*V{1,1,side};
                };
                g.tube(11,8,[&](float v){return four(post(v,0),x< -300?16.f:29.f);},gasket,X,.84f);
                for(float k:{-1.f,1.f})g.tube(11,6,[&](float v){
                    return four(post(v,x< -300?k*14:k*26)+Z*(4*side),5.7f);
                },chrome,X);
            }
            for(float x:{-892.f,-135.f,796.f}){
                if(!longRoof&&x< -300)continue;
                float y0=arch(x)+28;
                g.tube(17,5,[&](float u){
                    float y=mix(y0,910.f,u);
                    return four(edge(x+23*(1-u)*sinf(u*5),y,side),3);
                },well,X);
            }
            for(float x:{-667.f,129.f}){
                if(!longRoof&&x<0)continue;
                auto p=edge(x,749,side);
                g.oval(p,{97,27,4},lacquer.tint(.52f),20,9);
                box(p+Z*side*16,{147,24,31},11,chrome,3);
                g.oval(p-X*47,{27,27,21},chrome,16,9);
                g.oval(p-X*47+Z*side*21,{7,11,3},well,10,5);
            }
            V socket=edge(882,843,side);
            g.oval(socket,{64,19,25},chrome,12,6);
            g.rod(socket,socket+V{16,119,91*side},13,chrome,11);
            V tip=socket+V{6,163,107*side};
            g.oval(tip,{49,65,81},lacquer,22,15);
            g.oval(tip-X*27,{20,59,72},gasket,22,15);
            g.oval(tip-X*37,{14,52,66},chrome,22,15);
            // Windshield wiper, hinged at the scuttle.
            g.tube(14,7,[&](float t){return four(window(.147f+.027f*t).at(2,.5f+.366f*side*t),6);},gasket,Y);
        }
        auto rim=canopy(1).grow(19);
        Paint roof=longRoof?cream:lacquer;
        lid(rim,79,longRoof?72:81,roof);
        bead(rim,11,chrome);
        if(longRoof){
            for(float side:{-1.f,1.f}){
                for(float x:{-1133.f,96.f}){
                    g.rod({x,1541,side*512},{x,1622,side*512},19,gasket);
                    g.rod({x,1618,side*512},{x,1618,0},17,chrome);
                }
                g.curve({Q{-1322,1572,side*512,14},Q{-1181,1624,side*512,16},
                         Q{-477,1629,side*512,16},Q{116,1624,side*512,16},
                         Q{258,1570,side*512,14}},chrome,28,9);
            }
        }
    }
    void plate(float x,int a,int b){
        Scope p(g,Frame{{x,368,0}}.turn(Y,x>0?pi*.5f:-pi*.5f));
        box({},{406,117,23},11,chrome,3);
        box({0,0,12},{391,102,6},3,cream);
        // Four small raised figures in the enamel.
        auto digit=[&](float offset,int n){
            constexpr int mask[]={63,6,91,79,102,109,125,7,127,111};
            constexpr P end[]={{-19,34},{19,34},{19,0},{19,-34},{-19,-34},{-19,0},{-19,34},{19,0}};
            for(int k=0;k<7;k++)if(mask[n]&(1<<k)){
                P from=end[k==6?5:k],to=end[k+1];
                g.rod({offset+from.x,from.y,16},{offset+to.x,to.y,16},5,night,6);
            }
        };
        digit(-118,a/10);digit(-49,a%10);digit(49,b/10);digit(118,b%10);
        box({0,0,16},{24,8,4},1,night);
        for(float s:{-1.f,1.f})stud({169*s,0,14},6,5,chrome,7);
    }
    void fronts(){
        for(int end:{2,6}){
            int front=end==2?1:-1;
            Rail bumper=shell(367).grow(74);
            for(int side=end-1;side<=end+1;side++){
                g.patch(23,10,[&](float u,float v){
                    float a=pi*(v-.5f);
                    Rail b=bumper.grow(39*cosf(a)-39);
                    b.y+=72*sinf(a);
                    return Vertex(b.at(side,u),chrome);
                });
                bead(bumper,16,gasket,side,side);
            }
            for(float s:{-1.f,1.f}){
                for(float y:{345.f,395.f})
                    box({1824.f*front,y,s*416},{205,46,85},13,gasket,2);
                box({(front>0?1953.f:-1975.f),368,s*432},{64,208,54},24,chrome,3);
            }
        }
        plate(1978,estate?10:1,estate?16:20);
        plate(-1997,estate?10:1,estate?16:20);
        g.oval({1872,624,0},{39,139,425},chrome,29,15);
        g.oval({1888,624,0},{32,123,408},well,29,15);
        for(int j=-4;j<=4;j++){
            float y=j*24,scale=root(1-sq(y/118));
            g.tube(22,6,[&](float u){
                float z=(2*u-1)*395*scale;
                return Q{1895+31*root(1-sq(z/411)-sq(y/123)),624+y,z,4.1f};
            },chrome,Y);
        }
        g.oval({1927,633,0},{18,56,69},chrome,19,12);
        g.oval({1940,633,0},{9,44,53},lacquer,19,12);
        for(float s:{-1.f,1.f}){
            {
                Scope lamp(g,Frame{{1818,664,598*s}}.turn(Z,-.5f*pi).turn(X,.109f*s));
                spin({},{{0,-72},{121,-66},{149,-37},{151,11},{145,48},{127,62},
                         {117,57},{118,25},{0,21}},chrome,36);
                band({0,57,0},117,6,gasket,34,7);
                g.oval({0,42,0},{117,37,117},lens,32,17);
                for(int j=-5;j<=5;++j){
                    float x=j*19.f,r=root(sq(116)-x*x);
                    g.tube(14,5,[&](float u){
                        float z=r*(2*u-1);
                        return Q{x,42+37*root(1-(z*z+x*x)/sq(117)),z,1.7f};
                    },white);
                }
            }
            g.oval({1854,474,599*s},{36,47,79},chrome,15,9);
            g.oval({1871,474,599*s},{25,36,65},signal,15,9);
            box({-1869,647,591*s},{89,326,164},43,chrome,3);
            box({-1898,622,591*s},{61,230,132},28,tail,3);
            box({-1899,767,591*s},{55,53,119},19,signal,3);
            box({-1912,552,591*s},{35,36,114},15,lens,2);
            for(int j=0;j<5;j++)box({-1929,599.f+26*j,591*s},{4,4,107},2,tail.tint(1.132f));
            g.tube(29,6,[&](float u){
                float a=1-u;
                return Q{1072+545*u,960-14*sq(u),s*(453-41*sq(a)),3.7f};
            },lacquer.tint(.346f));
        }
        box({-1891,731,0},{19,28,904},8,chrome,2);
        box({-1901,731,0},{34,60,98},13,chrome,2);
    }
    void park(float x,float z,bool wagon){
        estate=wagon;
        lacquer=Paint(wagon?0x7cc4b0:0xc8463c,GLAZE,.237f);
        float roll=.02715f*(1-2*ramp(kerb,opposite,z));
        Scope at(g,Frame{{x,roadCrown(z),z}}.turn(X,roll).turn(Y,wagon?pi:0));
        size_t first=g.v.size();
        flanks();
        top();
        for(float end:{-1.f,1.f})for(float side:{-1.f,1.f})wheel(end,side);
        fronts();
        for(size_t i=first;i<g.v.size();++i){
            auto& v=g.v[i];
            v.c.w=-6;
        }
    }
    void build(){
        park(sites[0].x,sites[0].z,false);
        park(sites[1].x,sites[1].z,true);
    }
};
} // namespace jf::curtain
