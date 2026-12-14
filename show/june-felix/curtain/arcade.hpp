#pragma once
#include "pavement.hpp"
#include "../interior.hpp"

namespace jf::curtain {
// The pavement-facing shop under the flats. Model the space behind the
// glazing so the counter, loaves and pendant lights separate on the way up.
struct Arcade : Craft {
    using Craft::Craft;
    Paint pine{0x1e4542,WOOD,.346f},enamel{0x296257,GLAZE,.292f},
        shadow{0x172d2f,MATTE,.774f},rail{0x263032,STEEL,.447f},
        limestone{0xcab598,WALL,.867f},slate{0x575658,TILE,.81f},
        bronze{0xbb7942,BRASS,.418f},gold{0xe7b568,BRASS,.351f},
        glass{0x3b505a,GLASS,.114f},canvas{0x32715e,CLOTH,.776f},
        edge{0xe2cd97,CLOTH,.80f},opal{0xfbd594,LAMP,.54f},
        crust{0xd98639,BREAD,.746f},straw{0xe3b66d,CLOTH,.72f};

    void wainscot(V o,float w,float h,Paint paint){
        box(o,{w,h,54},6,paint);
        for(float s:{-1.f,1.f}){
            box(o+X*(s*(w*.5f-18))+Z*35,{36,h,43},5,paint.tint(1.08f));
            box(o+Y*(s*(h*.5f-18))+Z*35,{w-71,36,43},4,paint.tint(1.08f));
            box(o+Y*(s*(h*.5f-46))+Z*30,{w-88,16,18},3,paint.tint(1.131f));
            box(o+X*(s*(w*.5f-46))+Z*30,{16,h-108,18},3,paint.tint(1.14f));
        }
    }
    void sconce(V o){
        Scope s(g,Frame{o});
        stud({},76,39,bronze);
        g.curve({Q{0,0,0,13},Q{0,53,147,13},Q{0,12,206,13}},bronze,12,8,X);
        spin({0,-88,206},{{0,0},{124,0},{131,5},{122,11},{61,37},{37,71},{33,96},{0,101}},pine,26);
        band({0,-83,206},129,4,bronze);
        g.oval({0,-128,206},{61,65,61},opal,18,12);
    }
    void entrance(){
        Scope venue(g,Frame{{-3350,0,0}});
        box({0,70,53},{2284,140,917},12,limestone);
        box({0,161,47},{2078,42,521},5,slate);
        box({0,1373,-369},{1900,2458,92},6,pine);
        box({0,1374,-307},{56,2396,41},5,pine.tint(.731f));
        box({0,2824,-161},{2217,509,394},8,limestone);
        for(float d:{-1.f,1.f}){
            float x=d*458;
            box({x,1512,-314},{771,1456,35},4,bronze);
            box({x,1508,-293},{737,1426,13},3,glass);
            for(int i=-1;i<=1;i++){
                box({x,1508.f+i*350,-269},{753,26,43},3,pine);
                if(i!=0)box({x+127*i,1507,-262},{27,1472,39},4,pine);
            }
            wainscot({x,500,-305},737,463,pine.tint(1.086f));
            box({x,2377,-309},{759,144,53},6,pine.tint(1.112f));
            box({x,269,-259},{846,105,31},3,bronze.tint(.83f));
            box({d*61,1241,-245},{62,375,16},5,bronze);
            g.curve({Q{d*61,1370,-241,14},Q{d*61,1342,-177,13},
                     Q{d*61,1139,-177,14},Q{d*61,1117,-241,14}},gold,14,9,X);
            box({d*973,1332,-86},{175,2428,597},4,limestone);
            for(int i=0;i<7;i++)
                box({d*1054,181.f+i*361,155},{359,357,207},7,limestone.tint(.952f+.042f*(i%2)));
            for(float y:{249.f,2474.f,2567.f})
                box({d*1041,y,119},{458,92,441},7,limestone);
            sconce({d*1045,2132,262});
        }
        box({0,2564,119},{2589,164,437},6,limestone);
        box({0,2710,94},{2666,134,529},6,limestone);
        box({0,2802,89},{2755,54,563},8,limestone);
        box({0,2664,367},{580,204,53},8,pine);
        // Brass number on the lintel, set off the stone on enamel.
        for(float s:{-1.f,1.f}){
            box({s*48,2663,398},{17,116,19},5,gold);
            box({s*48,2608,398},{57,14,19},5,gold);
            g.rod({s*48,2719,398},{s*48-25,2702,398},8,gold,8);
        }
        box({1058,1171,271},{221,352,35},6,rail);
        for(int i=0;i<8;i++){
            float y=1048.f+35*i;
            box({1038,y,291},{122,23,4},1,linen);
            stud({1140,y,294},9,12,gold,9);
        }
        box({0,147,354},{1237,14,265},5,walnut);
    }
    void boule(V o,float r,Paint dye){
        Scope bread(g,Frame{o});
        g.patch(21,9,[&](float u,float v){
            float a=tau*u,b=.53f*pi*v;
            float s=1+.014f*sinf(a*5+v);
            float h=r*sinf(b)*.838f;
            V p={r*1.26f*s*cosf(b)*sinf(a),h,r*s*cosf(b)*cosf(a)};
            return Vertex(p,dye.tint(.942f+.167f*v));
        },true);
        for(int i=-1;i<=1;i++)
            g.tube(8,5,[&](float t){
                float x=i*.527f+(t-.5f)*.31f,z=(t-.5f)*1.151f;
                float y=.835f*root(1-z*z-x*x/1.59f);
                return four(V{x,y,z}*r,1+r*.051f*sinf(pi*t));
            },straw,Y,.72f);
    }
    void basket(V o,int count,int seed){
        Scope rack(g,Frame{o});
        Dice d{uint32_t(seed)};
        spin({},{{0,0},{109,0},{137,23},{182,217},{205,309},{205,327},{187,327},
                 {178,294},{152,221},{0,180}},oak,22);
        for(int j=0;j<17;j++)band({0,j*17.f+33,0},140+j*3.98f,7,j%4?honey:oak,23,5);
        for(int j=0;j<count;j++){
            float a=tau*j/count;
            float length=d.range(413,572);
            Scope baguette(g,Frame{{125*sinf(a),317,125*cosf(a)}}.turn(Y,a).turn(X,d.range(.124,.377)));
            float r=d.range(35,42);
            Paint color=crust.tint(d.range(.86,1.141f));
            g.oval({0,length*.44f,0},{r,length*.619f,r},color,11,14);
            for(int i=0;i<4;i++){
                float v=.193f+i*.201f;
                Scope score(g,Frame{{0,length*v,r*.953f*root(1-sq((v-.44f)/.619f))}}.turn(Z,.604f));
                g.oval({},{29,7,5},straw,8,4);
            }
        }
    }
    void display(){
        Scope shop(g,Frame{{3181,0,0}});
        box({0,1481,-2671},{8400,3104,170},2,Paint(0x684234,WOOD));
        box({0,2952,-1132},{8514,86,3404},4,limestone);
        box({0,-31,-1200},{8290,79,2908},5,walnut);
        for(float d:{-1.f,1.f})box({4103*d,1441,-1242},{129,2920,2779},4,oak);
        for(int j=-2;j<=2;j++){
            Scope bay(g,Frame{{1571.f*j,0,-46}});
            wainscot({0,271,0},1459,463,pine);
            box({0,2287,-8},{1584,406,148},4,pine);
            box({0,516,38},{1586,84,203},9,enamel);
            box({0,668,-247},{1487,196,509},9,oak);
            box({0,689,11},{1483,57,21},2,bronze);
            box({0,765,-249},{1493,44,577},7,honey);
            for(float d:{-1.f,1.f}){
                box({774*d,1353,-69},{91,2532,274},5,pine);
                box({763*d,1271,72},{15,1402,16},4,bronze);
            }
            box({0,1973,-6},{1493,43,85},4,bronze);
            box({0,1803,-1189},{1456,44,293},5,oak);
            box({0,1694,-2497},{1466,821,55},5,walnut);
            for(int n=0;n<12;n++)
                box({n*116.f-649,1666,-2463},{97,519,11},4,Paint(n%3?0x835438:0xaa7148,WOOD));
            box({0,1390,-2390},{1536,47,364},3,honey);
            if(j%2){
                basket({-341,787,-269},8,j+143);
                basket({164,787,-278},7,j+174);
            }else{
                for(int k=-2;k<=2;k++)boule({k*248.f,787,-159},87,crust.tint(.966f+.087f*k));
                for(int k=-2;k<=2;k++)boule({k*247.f+33,787,-392},93,crust.tint(.828f));
                box({0,1121,-305},{1271,33,416},4,honey);
                for(float s:{-1.f,1.f})box({s*601,944,-301},{37,358,67},4,bronze);
                for(int k=-2;k<=2;k++)boule({k*253.f,1139,-239},82,crust.tint(1.084f));
            }
            for(float d:{-1.f,1.f}){
                box({d*373,1278,-31},{139,84,7},3,linen);
                box({d*373,1292,-26},{86,9,3},0,oak);
                box({d*373,1265,-26},{44,7,3},0,bronze);
                g.rod({d*373,1236,-31},{d*373,777,-31},3,gold,7);
            }
            float y=1720.f-127*(j%2);
            g.rod({0,2946,-614},{0,y,-614},5,rail);
            spin({0,y,-614},{{0,0},{186,0},{196,17},{142,34},{57,82},{54,153},{36,201},{0,201}},bronze,24);
            g.oval({0,y-54,-614},{92,102,92},opal,22,12);
            band({0,y+1,-614},191,6,brass);
        }
        box({0,103,-13},{8054,167,180},9,pine);
        box({0,518,8},{8140,119,225},6,pine);
    }

    void lettering(){
        Scope logo(g,Frame{{1268,2325,1436}});
        auto line=[&](float x,float y,float a,float b){
            g.rod({x,y,0},{a,b,0},9.51f,gold,11);
            for(V o:{V{x,y,0},V{a,b,0}})g.oval(o,vec(9.51f),gold,10,6);
        };
        auto bowl=[&](float x,float y,float advance,float h){
            g.tube(24,10,[&](float t){
                return Q{x+sinf(t*pi)*advance,y+h*cosf(t*pi),0,9.51f};
            },gold,Z);
        };
        // Simple, evenly cut brass tube lettering on the pelmet.
        line(-731,-82,-731,82);
        for(float y:{-82.f,0.f,82.f})line(-731,y,-665,y);
        bowl(-665,41,53,41);bowl(-665,-41,61,41);
        line(-485,-82,-415,82);line(-415,82,-345,-82);line(-454,-25,-376,-25);
        line(-207,-82,-207,82);line(-204,-9,-85,82);line(-163,23,-86,-82);
        line(58,-82,58,82);line(58,82,180,82);line(58,0,144,0);line(58,-82,180,-82);
        line(324,-82,324,82);line(324,82,390,82);line(324,-3,390,-3);
        bowl(390,39.5,48,42.5);line(377,-3,442,-82);
        line(568,82,639,0);line(639,0,706,82);line(639,0,639,-82);
        for(float d:{-1.f,1.f}){
            line(d*817,0,d*1063,0);
            for(int j=0;j<4;j++)for(float s:{-1.f,1.f}){
                Scope rye(g,Frame{{d*(888+57*j),s*28,0}}.turn(Z,d*s*.49f));
                g.oval({},{32,11,5},gold,12,7);
            }
        }
    }
    void awning(){
        for(int j=0;j<24;j++){
            Scope bar(g,Frame{{-1823.f+391*j,0,72}});
            g.patch(16,12,[&](float u,float v){
                float slack=sinf(pi*u)*sinf(pi*v);
                V p={391.4f*(u-.5f),2866-415*v-48*slack,1341*v};
                return Vertex(p,canvas.tint(.913f+.117f*slack+.041f*cosf(61*u)*ss(.29f,.48f,fabsf(u-.5f))));
            },false,-1);
            g.patch(16,4,[&](float u,float v){
                float curve=root(1-sq(2*u-1));
                float r=2451-183*v-76.f*v*curve;
                return Vertex(V{391.4f*(u-.5f),r,1341+9*sinf(pi*v)},
                              v>.76f?edge:canvas.tint(.891f));
            },false,-1);
            g.rod({-195.5,2865,0},{-195.5,2451,1340},4,canvas.tint(1.26f),7);
            if(j%6==0){
                g.rod({-195,1973,0},{-195,2447,1329},17,rail);
                g.rod({-195,2819,0},{-195,2447,1329},17,rail);
                stud({-196,1973,0},63,94,bronze);
            }
        }
        box({2681,2644,-27},{9773,761,239},6,pine);
        box({2681,2892,93},{9732,98,261},6,enamel);
        box({2681,2938,148},{9761,27,281},4,bronze);
        box({2681,2437,1390},{9426,45,52},6,pine);
        lettering();
    }
    void sideDoor(){
        Scope door(g,Frame{{-1447,0,-64}});
        box({0,1269,-172},{1172,2597,69},7,pine);
        box({0,1259,-121},{994,1811,32},5,bronze);
        box({0,1263,-96},{948,1770,26},3,glass);
        box({0,931,-64},{956,88,75},3,pine);
        box({0,1901,-57},{964,45,74},5,pine);
        for(float d:{-1.f,1.f})box({d*578,1298,-68},{131,2624,381},6,pine);
        wainscot({0,316,-89},1023,466,pine);
        g.rod({351,972,-28},{351,1412,-28},19,gold);
        for(float y:{972.f,1412.f})g.rod({351,y,-62},{351,y,-28},14,bronze);
        box({0,67,-33},{1174,139,428},14,slate);
        box({0,2299,-46},{1166,251,133},7,enamel);
    }
    void groundBay(){
        Scope flat(g,Frame{{-6059,0,0}});
        box({0,1531,-73},{2889,3062,204},0,Paint(0x99614a,BLOCK));
        box({0,1418,64},{2125,1854,192},8,limestone);
        box({0,1474,159},{1792,1594,54},4,rail);
        box({0,1463,193},{1693,1533,36},2,glass);
        for(int i=-1;i<=1;i++)box({419.f*i,1453,248},{52,1541,96},4,rail);
        box({0,1829,239},{1684,51,83},3,rail);
        box({0,2394,153},{2180,171,343},7,limestone);
        box({0,2476,178},{2227,76,419},6,limestone);
        box({0,570,241},{2232,194,411},7,limestone);
        box({0,676,271},{2129,45,424},7,limestone);
        for(int j=-3;j<=3;j++)plant({239.f*j,699,372},.936f,j%2?1:0,608+j);
        for(int j=-8;j<=8;j++)g.rod({126.f*j,679,489},{126.f*j,1022,489},13,rail,7);
        g.rod({-1045,1004,489},{1045,1004,489},23,rail,10);
    }
    void build(){
        Scope streetfront(g,Frame{{-750,flagstone,front}}.turn(Y,pi));
        box({0,2772,-162},{15004,555,239},3,limestone);
        box({0,2975,0},{15069,159,475},7,limestone);
        box({0,3024,174},{15127,71,246},8,limestone.tint(1.14f));
        box({7164,1343,-124},{680,2757,261},4,pine);
        groundBay();
        entrance();
        sideDoor();
        display();
        awning();
    }
};
} // namespace jf::curtain
